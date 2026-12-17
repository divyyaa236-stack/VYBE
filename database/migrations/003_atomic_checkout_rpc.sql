-- ==============================================================================
-- VYBE — Atomic PostgreSQL Functions for Inventory-Safe Checkout
-- ==============================================================================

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
  v_item JSONB;
  v_variant_id UUID;
  v_qty INTEGER;
  v_unit_price NUMERIC(12, 2);
  v_stock INTEGER;
  v_product RECORD;
  v_variant RECORD;
  v_primary_img TEXT;
  v_subtotal NUMERIC(12, 2) := 0;
  v_discount NUMERIC(12, 2) := 0;
  v_shipping NUMERIC(12, 2) := 0;
  v_total NUMERIC(12, 2) := 0;
  v_coupon RECORD;
  v_order_id UUID;
  v_order_ref TEXT;
BEGIN
  IF jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cart cannot be empty';
  END IF;

  -- Lock inventory rows in deterministic order to avoid deadlocks and overselling
  FOR v_item IN
    SELECT value FROM jsonb_array_elements(p_items) ORDER BY (value->>'variant_id')
  LOOP
    v_variant_id := (v_item->>'variant_id')::UUID;
    v_qty := (v_item->>'quantity')::INTEGER;

    IF v_qty IS NULL OR v_qty <= 0 OR v_qty > 20 THEN
      RAISE EXCEPTION 'Invalid quantity for variant %', v_variant_id;
    END IF;

    SELECT pv.*, p.id AS prod_id, p.name AS prod_name, p.base_price, p.status AS prod_status
    INTO v_variant
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_variant_id;

    IF NOT FOUND OR v_variant.is_active = FALSE OR v_variant.prod_status <> 'published' THEN
      RAISE EXCEPTION 'Variant % is unavailable for purchase', v_variant_id;
    END IF;

    SELECT quantity INTO v_stock
    FROM public.inventory
    WHERE variant_id = v_variant_id
    FOR UPDATE;

    IF NOT FOUND OR v_stock < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for % (% / %)', v_variant.prod_name, v_variant.size, v_variant.colour;
    END IF;

    v_unit_price := COALESCE(v_variant.price_override, v_variant.base_price);
    v_subtotal := v_subtotal + (v_unit_price * v_qty);
  END LOOP;

  -- Validate and apply coupon server-side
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

    IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
      RAISE EXCEPTION 'Coupon usage limit has been reached';
    END IF;

    IF v_subtotal < v_coupon.min_order_amount THEN
      RAISE EXCEPTION 'Minimum order amount of ₹% required for this coupon', v_coupon.min_order_amount;
    END IF;

    IF v_coupon.discount_type = 'percentage' THEN
      v_discount := ROUND((v_subtotal * v_coupon.discount_value) / 100.0, 2);
      IF v_coupon.max_discount_amount IS NOT NULL AND v_discount > v_coupon.max_discount_amount THEN
        v_discount := v_coupon.max_discount_amount;
      END IF;
    ELSE
      v_discount := LEAST(v_coupon.discount_value, v_subtotal);
    END IF;

    UPDATE public.coupons SET used_count = used_count + 1 WHERE id = v_coupon.id;
  END IF;

  IF (v_subtotal - v_discount) < p_free_shipping_threshold THEN
    v_shipping := p_standard_shipping_fee;
  END IF;

  v_total := GREATEST(0, v_subtotal - v_discount + v_shipping);
  v_order_ref := 'VYBE-' || TO_CHAR(NOW(), 'YYYY') || '-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 6));

  INSERT INTO public.orders (
    order_reference, user_id, customer_email, customer_name, customer_phone,
    currency, subtotal, discount_amount, shipping_fee, total_amount,
    coupon_code, status, payment_status, shipping_address_snapshot, notes
  )
  VALUES (
    v_order_ref, p_user_id, p_customer_email, p_customer_name, p_customer_phone,
    'INR', v_subtotal, v_discount, v_shipping, v_total,
    COALESCE(UPPER(TRIM(p_coupon_code)), ''), 'confirmed', 'pending', p_shipping_address, COALESCE(p_notes, '')
  )
  RETURNING id INTO v_order_id;

  -- Decrement inventory and insert immutable order_items snapshots
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_variant_id := (v_item->>'variant_id')::UUID;
    v_qty := (v_item->>'quantity')::INTEGER;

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
    SET quantity = quantity - v_qty
    WHERE variant_id = v_variant_id;

    INSERT INTO public.order_items (
      order_id, product_id, variant_id,
      product_name_snapshot, sku_snapshot, size_snapshot, colour_snapshot,
      image_url_snapshot, quantity, unit_price, line_total
    )
    VALUES (
      v_order_id, v_variant.prod_id, v_variant_id,
      v_variant.prod_name, v_variant.sku, v_variant.size, v_variant.colour,
      COALESCE(v_primary_img, ''), v_qty, v_unit_price, v_unit_price * v_qty
    );
  END LOOP;

  INSERT INTO public.payments (order_id, provider, provider_reference, amount, currency, status, metadata)
  VALUES (v_order_id, 'unconfigured', 'INIT-' || v_order_ref, v_total, 'INR', 'pending', jsonb_build_object('mode', 'test_awaiting_provider'));

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_reference', v_order_ref,
    'subtotal', v_subtotal,
    'discount_amount', v_discount,
    'shipping_fee', v_shipping,
    'total_amount', v_total,
    'currency', 'INR'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_order_atomic(
  UUID, TEXT, TEXT, TEXT, JSONB, TEXT, JSONB, NUMERIC, NUMERIC, TEXT
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_order_atomic(
  UUID, TEXT, TEXT, TEXT, JSONB, TEXT, JSONB, NUMERIC, NUMERIC, TEXT
) TO service_role;
