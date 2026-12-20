-- Unpaid orders reserve stock until payment capture or reservation expiry.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS guest_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS reservation_expires_at TIMESTAMPTZ;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS provider_order_id TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.inventory'::regclass
      AND conname = 'inventory_reserved_not_above_quantity'
  ) THEN
    ALTER TABLE public.inventory
      ADD CONSTRAINT inventory_reserved_not_above_quantity
      CHECK (reserved_quantity <= quantity) NOT VALID;
  END IF;
END;
$$;

ALTER TABLE public.inventory
  VALIDATE CONSTRAINT inventory_reserved_not_above_quantity;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_provider_order_id
  ON public.payments(provider, provider_order_id)
  WHERE provider_order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_one_per_order
  ON public.payments(order_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_provider_reference
  ON public.payments(provider, provider_reference)
  WHERE provider_reference <> '' AND provider <> 'unconfigured';
CREATE INDEX IF NOT EXISTS idx_orders_unpaid_reservation_expiry
  ON public.orders(reservation_expires_at)
  WHERE status = 'pending' AND payment_status IN ('pending', 'awaiting_verification');

DROP FUNCTION IF EXISTS public.create_order_atomic(
  UUID, TEXT, TEXT, TEXT, JSONB, TEXT, JSONB, NUMERIC, NUMERIC, TEXT
);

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
  p_notes TEXT DEFAULT '',
  p_guest_token_hash TEXT DEFAULT NULL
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
  IF (p_user_id IS NULL) = (p_guest_token_hash IS NULL) THEN
    RAISE EXCEPTION 'Exactly one authenticated customer or guest checkout token is required';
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

  -- Merge repeated variant IDs before taking deterministic inventory locks.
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
    v_variant.base_price := COALESCE(v_variant.price_override, v_variant.base_price);
    IF v_variant.base_price IS NULL OR v_variant.base_price < 0 THEN
      RAISE EXCEPTION 'Invalid price for variant %', v_variant_id;
    END IF;
    v_subtotal := v_subtotal + (v_variant.base_price * v_qty);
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
    order_reference, user_id, guest_token_hash, customer_email, customer_name, customer_phone,
    currency, subtotal, discount_amount, shipping_fee, total_amount, coupon_code,
    status, payment_status, reservation_expires_at, shipping_address_snapshot, notes
  )
  VALUES (
    v_order_ref, p_user_id, p_guest_token_hash, LOWER(TRIM(p_customer_email)),
    TRIM(p_customer_name), TRIM(p_customer_phone), 'INR', v_subtotal, v_discount,
    v_shipping, v_total, COALESCE(UPPER(TRIM(p_coupon_code)), ''),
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
    v_variant.base_price := COALESCE(v_variant.price_override, v_variant.base_price);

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
      v_variant.base_price, v_variant.base_price * v_qty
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

CREATE OR REPLACE FUNCTION public.expire_unpaid_orders()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_expired_count INTEGER := 0;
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
    -- Release reserved inventory per variant, aggregating all order_items lines
    -- for that variant so duplicate lines release the full reserved quantity.
    -- GREATEST(0, ...) guarantees reserved_quantity never drops below zero.
    UPDATE public.inventory inv
    SET reserved_quantity = GREATEST(0, inv.reserved_quantity - coalesced.qty)
    FROM (
      SELECT item.variant_id, SUM(item.quantity)::INTEGER AS qty
      FROM public.order_items item
      WHERE item.order_id = v_order.id
        AND item.variant_id IS NOT NULL
      GROUP BY item.variant_id
    ) AS coalesced
    WHERE inv.variant_id = coalesced.variant_id;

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

CREATE OR REPLACE FUNCTION public.capture_paid_order_atomic(
  p_order_id UUID,
  p_provider_order_id TEXT,
  p_provider_payment_id TEXT,
  p_amount_paise BIGINT,
  p_currency TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_payment RECORD;
  v_coupon RECORD;
  v_expected_lines INTEGER;
  v_updated_lines INTEGER;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  SELECT * INTO v_payment FROM public.payments WHERE order_id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment record not found'; END IF;

  IF v_order.payment_status = 'paid' THEN
    IF v_payment.provider_order_id = p_provider_order_id
       AND v_payment.provider_reference = p_provider_payment_id THEN
      RETURN jsonb_build_object('verified', TRUE, 'payment_status', 'paid', 'duplicate', TRUE);
    END IF;
    RAISE EXCEPTION 'A different payment was already applied to this order';
  END IF;
  IF v_order.payment_status NOT IN ('pending', 'awaiting_verification')
     OR v_order.status <> 'pending'
     OR v_order.reservation_expires_at <= NOW() THEN
    RAISE EXCEPTION 'Order is not eligible for payment capture';
  END IF;
  IF v_payment.provider <> 'razorpay'
     OR v_payment.provider_order_id IS DISTINCT FROM p_provider_order_id
     OR p_provider_payment_id IS NULL
     OR p_currency <> 'INR'
     OR v_order.currency <> 'INR'
     OR p_amount_paise <> ROUND(v_order.total_amount * 100)::BIGINT
     OR v_payment.amount <> v_order.total_amount THEN
    RAISE EXCEPTION 'Provider payment does not match the VYBE order';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.order_items item
    LEFT JOIN public.inventory inv ON inv.variant_id = item.variant_id
    WHERE item.order_id = p_order_id
      AND (
        item.variant_id IS NULL
        OR
        inv.variant_id IS NULL
        OR inv.quantity < item.quantity
        OR inv.reserved_quantity < item.quantity
      )
  ) THEN
    RAISE EXCEPTION 'Unable to consume inventory reservation';
  END IF;

  UPDATE public.inventory inv
  SET quantity = inv.quantity - item.quantity,
      reserved_quantity = inv.reserved_quantity - item.quantity
  FROM public.order_items item
  WHERE item.order_id = p_order_id
    AND inv.variant_id = item.variant_id
    AND inv.quantity >= item.quantity
    AND inv.reserved_quantity >= item.quantity;
  GET DIAGNOSTICS v_updated_lines = ROW_COUNT;
  SELECT COUNT(*)::INTEGER INTO v_expected_lines
  FROM public.order_items
  WHERE order_id = p_order_id;
  IF v_updated_lines <> v_expected_lines THEN
    RAISE EXCEPTION 'Unable to consume all inventory reservations';
  END IF;

  IF v_order.coupon_code <> '' THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE UPPER(code) = UPPER(v_order.coupon_code)
    FOR UPDATE;
    IF FOUND THEN
      IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
        RAISE EXCEPTION 'Coupon usage limit changed before payment capture';
      END IF;
      UPDATE public.coupons SET used_count = used_count + 1 WHERE id = v_coupon.id;
    END IF;
  END IF;

  UPDATE public.orders SET payment_status = 'paid', status = 'confirmed' WHERE id = p_order_id;
  UPDATE public.payments
  SET provider = 'razorpay',
      provider_reference = p_provider_payment_id,
      status = 'captured',
      metadata = metadata || jsonb_build_object(
        'provider_order_id', p_provider_order_id,
        'verified_via', 'provider_api_and_hmac'
      ),
      updated_at = NOW()
  WHERE order_id = p_order_id;

  RETURN jsonb_build_object('verified', TRUE, 'payment_status', 'paid', 'duplicate', FALSE);
END;
$$;

REVOKE ALL ON FUNCTION public.create_order_atomic(
  UUID, TEXT, TEXT, TEXT, JSONB, TEXT, JSONB, NUMERIC, NUMERIC, TEXT, TEXT
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_order_atomic(
  UUID, TEXT, TEXT, TEXT, JSONB, TEXT, JSONB, NUMERIC, NUMERIC, TEXT, TEXT
) TO service_role;

REVOKE ALL ON FUNCTION public.expire_unpaid_orders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_unpaid_orders() TO service_role;

REVOKE ALL ON FUNCTION public.capture_paid_order_atomic(UUID, TEXT, TEXT, BIGINT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.capture_paid_order_atomic(UUID, TEXT, TEXT, BIGINT, TEXT)
  TO service_role;
