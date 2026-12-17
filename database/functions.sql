-- ==============================================================================
-- VYBE — Checkout functions (signed-in customers only)
-- Run after schema.sql and rls.sql. Safe to re-run.
-- ==============================================================================

-- Remove older versions, including the guest-checkout one.
DROP FUNCTION IF EXISTS public.create_order_atomic(
  UUID, TEXT, TEXT, TEXT, JSONB, TEXT, JSONB, NUMERIC, NUMERIC, TEXT
);
DROP FUNCTION IF EXISTS public.create_order_atomic(
  UUID, TEXT, TEXT, TEXT, JSONB, TEXT, JSONB, NUMERIC, NUMERIC, TEXT, TEXT
);

-- Releases stock held by unpaid orders whose 30-minute hold has expired.
CREATE OR REPLACE FUNCTION public.expire_unpaid_orders()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_expired_count INTEGER := 0;
  v_expected_lines INTEGER;
  v_updated_lines INTEGER;
BEGIN
  FOR v_order IN
    SELECT id
    FROM public.orders
    WHERE payment_status IN ('pending', 'awaiting_verification')
      AND status = 'pending'
      AND reservation_expires_at <= NOW()
    ORDER BY reservation_expires_at, id
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.inventory inv
    SET reserved_quantity = inv.reserved_quantity - item.quantity
    FROM public.order_items item
    WHERE item.order_id = v_order.id
      AND inv.variant_id = item.variant_id
      AND inv.reserved_quantity >= item.quantity;
    GET DIAGNOSTICS v_updated_lines = ROW_COUNT;

    SELECT COUNT(*)::INTEGER INTO v_expected_lines
    FROM public.order_items
    WHERE order_id = v_order.id AND variant_id IS NOT NULL;
    IF v_updated_lines <> v_expected_lines THEN
      RAISE EXCEPTION 'Unable to release all inventory reservations for order %', v_order.id;
    END IF;

    UPDATE public.orders
    SET status = 'cancelled', payment_status = 'failed'
    WHERE id = v_order.id;
    UPDATE public.payments
    SET status = 'failed', updated_at = NOW()
    WHERE order_id = v_order.id AND status IN ('pending', 'authorized');

    v_expired_count := v_expired_count + 1;
  END LOOP;
  RETURN v_expired_count;
END;
$$;

-- Creates a pending, unpaid order for a signed-in customer and holds stock for 30 minutes.
CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_user_id UUID,
  p_customer_email TEXT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_shipping_address JSONB,
  p_coupon_code TEXT DEFAULT NULL,
  p_items JSONB DEFAULT '[]'::JSONB,
  p_free_shipping_threshold NUMERIC DEFAULT 15000,
  p_standard_shipping_fee NUMERIC DEFAULT 450,
  p_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item RECORD;
  v_variant_id UUID;
  v_qty INTEGER;
  v_available INTEGER;
  v_variant RECORD;
  v_primary_img TEXT;
  v_unit_price NUMERIC(12, 2);
  v_subtotal NUMERIC(12, 2) := 0;
  v_discount NUMERIC(12, 2) := 0;
  v_shipping NUMERIC(12, 2) := 0;
  v_total NUMERIC(12, 2) := 0;
  v_coupon RECORD;
  v_active_coupon_reservations INTEGER := 0;
  v_order_id UUID;
  v_order_ref TEXT;
  v_reservation_expires_at TIMESTAMPTZ;
BEGIN
  -- Sign-in is mandatory. Guest checkout is not allowed.
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Please sign in to place an order';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Customer profile not found. Please sign in again';
  END IF;
  IF COALESCE(NULLIF(TRIM(p_customer_email), ''), '') = ''
     OR p_customer_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     OR COALESCE(NULLIF(TRIM(p_customer_name), ''), '') = ''
     OR COALESCE(NULLIF(TRIM(p_customer_phone), ''), '') = '' THEN
    RAISE EXCEPTION 'Customer email, name, and phone are required';
  END IF;
  IF COALESCE(jsonb_typeof(p_shipping_address), '') <> 'object'
     OR COALESCE(NULLIF(TRIM(p_shipping_address->>'line1'), ''), '') = ''
     OR COALESCE(NULLIF(TRIM(p_shipping_address->>'city'), ''), '') = ''
     OR COALESCE(NULLIF(TRIM(p_shipping_address->>'state'), ''), '') = ''
     OR COALESCE(NULLIF(TRIM(p_shipping_address->>'postal_code'), ''), '') = '' THEN
    RAISE EXCEPTION 'A complete shipping address is required';
  END IF;
  IF p_free_shipping_threshold < 0 OR p_standard_shipping_fee < 0 THEN
    RAISE EXCEPTION 'Shipping configuration cannot be negative';
  END IF;
  IF COALESCE(jsonb_typeof(p_items), '') <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cart cannot be empty';
  END IF;

  PERFORM public.expire_unpaid_orders();

  -- Check and lock every item first, in a fixed order, to avoid deadlocks.
  FOR v_item IN
    SELECT grouped.variant_id, grouped.quantity
    FROM (
      SELECT raw.variant_id, SUM(raw.quantity)::INTEGER AS quantity
      FROM jsonb_to_recordset(p_items) AS raw(variant_id UUID, quantity INTEGER)
      GROUP BY raw.variant_id
    ) AS grouped
    ORDER BY grouped.variant_id
  LOOP
    v_variant_id := v_item.variant_id;
    v_qty := v_item.quantity;
    IF v_variant_id IS NULL OR v_qty IS NULL OR v_qty <= 0 OR v_qty > 20 THEN
      RAISE EXCEPTION 'Invalid or excessive quantity for variant %', v_variant_id;
    END IF;

    SELECT pv.*, p.id AS prod_id, p.name AS prod_name, p.base_price, p.status AS prod_status
    INTO v_variant
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_variant_id
    FOR UPDATE OF pv, p;

    IF NOT FOUND OR v_variant.is_active IS NOT TRUE OR v_variant.prod_status <> 'published' THEN
      RAISE EXCEPTION 'Variant % is unavailable for purchase', v_variant_id;
    END IF;

    SELECT quantity - reserved_quantity INTO v_available
    FROM public.inventory
    WHERE variant_id = v_variant_id
    FOR UPDATE;

    IF NOT FOUND OR v_available < v_qty THEN
      RAISE EXCEPTION 'Insufficient available stock for variant %', v_variant_id;
    END IF;

    v_unit_price := COALESCE(v_variant.price_override, v_variant.base_price);
    v_subtotal := v_subtotal + (v_unit_price * v_qty);
  END LOOP;

  IF p_coupon_code IS NOT NULL AND TRIM(p_coupon_code) <> '' THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE UPPER(code) = UPPER(TRIM(p_coupon_code))
      AND is_active = TRUE
      AND starts_at <= NOW()
      AND (expires_at IS NULL OR expires_at >= NOW())
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Coupon code is invalid or expired';
    END IF;
    IF v_coupon.usage_limit IS NOT NULL THEN
      SELECT COUNT(*)::INTEGER INTO v_active_coupon_reservations
      FROM public.orders
      WHERE UPPER(coupon_code) = UPPER(v_coupon.code)
        AND status = 'pending'
        AND payment_status IN ('pending', 'awaiting_verification')
        AND reservation_expires_at > NOW();
      IF v_coupon.used_count + v_active_coupon_reservations >= v_coupon.usage_limit THEN
        RAISE EXCEPTION 'Coupon usage limit has been reached';
      END IF;
    END IF;
    IF v_subtotal < v_coupon.min_order_amount THEN
      RAISE EXCEPTION 'Minimum order amount of ₹% required for this coupon', v_coupon.min_order_amount;
    END IF;

    IF v_coupon.discount_type = 'percentage' THEN
      v_discount := LEAST(v_subtotal, ROUND((v_subtotal * v_coupon.discount_value) / 100.0, 2));
      IF v_coupon.max_discount_amount IS NOT NULL THEN
        v_discount := LEAST(v_discount, v_coupon.max_discount_amount);
      END IF;
    ELSE
      v_discount := LEAST(v_coupon.discount_value, v_subtotal);
    END IF;
  END IF;

  IF (v_subtotal - v_discount) < p_free_shipping_threshold THEN
    v_shipping := p_standard_shipping_fee;
  END IF;
  v_total := GREATEST(0, v_subtotal - v_discount + v_shipping);
  v_order_ref := 'VYBE-' || TO_CHAR(NOW(), 'YYYY') || '-' ||
    UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 6));
  v_reservation_expires_at := NOW() + INTERVAL '30 minutes';

  INSERT INTO public.orders (
    order_reference, user_id, customer_email, customer_name, customer_phone,
    currency, subtotal, discount_amount, shipping_fee, total_amount, coupon_code,
    status, payment_status, reservation_expires_at, shipping_address_snapshot, notes
  )
  VALUES (
    v_order_ref, p_user_id, LOWER(TRIM(p_customer_email)), TRIM(p_customer_name), TRIM(p_customer_phone),
    'INR', v_subtotal, v_discount, v_shipping, v_total, COALESCE(UPPER(TRIM(p_coupon_code)), ''),
    'pending', 'pending', v_reservation_expires_at, p_shipping_address, COALESCE(p_notes, '')
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN
    SELECT grouped.variant_id, grouped.quantity
    FROM (
      SELECT raw.variant_id, SUM(raw.quantity)::INTEGER AS quantity
      FROM jsonb_to_recordset(p_items) AS raw(variant_id UUID, quantity INTEGER)
      GROUP BY raw.variant_id
    ) AS grouped
    ORDER BY grouped.variant_id
  LOOP
    v_variant_id := v_item.variant_id;
    v_qty := v_item.quantity;

    SELECT pv.*, p.id AS prod_id, p.name AS prod_name, p.base_price
    INTO v_variant
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_variant_id;

    SELECT url INTO v_primary_img
    FROM public.product_images
    WHERE product_id = v_variant.prod_id
    ORDER BY is_primary DESC, display_order ASC
    LIMIT 1;

    v_unit_price := COALESCE(v_variant.price_override, v_variant.base_price);

    UPDATE public.inventory
    SET reserved_quantity = reserved_quantity + v_qty
    WHERE variant_id = v_variant_id;

    INSERT INTO public.order_items (
      order_id, product_id, variant_id, product_name_snapshot, sku_snapshot,
      size_snapshot, colour_snapshot, image_url_snapshot, quantity, unit_price, line_total
    )
    VALUES (
      v_order_id, v_variant.prod_id, v_variant_id, v_variant.prod_name, v_variant.sku,
      v_variant.size, v_variant.colour, COALESCE(v_primary_img, ''), v_qty,
      v_unit_price, v_unit_price * v_qty
    );
  END LOOP;

  INSERT INTO public.payments (order_id, provider, provider_reference, amount, currency, status, metadata)
  VALUES (
    v_order_id, 'unconfigured', '', v_total, 'INR', 'pending',
    jsonb_build_object('mode', 'awaiting_provider_configuration')
  );

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_reference', v_order_ref,
    'subtotal', v_subtotal,
    'discount_amount', v_discount,
    'shipping_fee', v_shipping,
    'total_amount', v_total,
    'currency', 'INR',
    'status', 'pending',
    'payment_status', 'pending',
    'reservation_expires_at', v_reservation_expires_at
  );
END;
$$;

-- Only the trusted server (service_role) may call these.
REVOKE ALL ON FUNCTION public.create_order_atomic(
  UUID, TEXT, TEXT, TEXT, JSONB, TEXT, JSONB, NUMERIC, NUMERIC, TEXT
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_order_atomic(
  UUID, TEXT, TEXT, TEXT, JSONB, TEXT, JSONB, NUMERIC, NUMERIC, TEXT
) TO service_role;

REVOKE ALL ON FUNCTION public.expire_unpaid_orders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_unpaid_orders() TO service_role;