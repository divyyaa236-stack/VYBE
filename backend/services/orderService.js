import crypto from 'crypto';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoStore } from './demoStoreService.js';
import { getCart, clearCart } from './cartService.js';
import {
  availableStock,
  canReserveCoupon,
  countActiveCouponReservations,
  expireDemoReservations,
  normalizeOrderItems,
  reserveDemoInventory,
  withCheckoutLock,
} from './checkoutDomain.js';
import { AppError } from '../middleware/errorHandler.js';

export async function validateCoupon({ code, subtotal }) {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please enter a coupon code.');
  }

  let coupon = null;
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('coupons')
      .select('*')
      .ilike('code', cleanCode)
      .eq('is_active', true)
      .maybeSingle();
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    coupon = data;
  } else {
    coupon = demoStore.state.coupons.find(
      (c) => c.code.toUpperCase() === cleanCode && c.is_active
    );
  }

  if (!coupon) {
    throw new AppError(404, 'COUPON_INVALID', 'This privilege code is invalid or inactive.');
  }
  if (coupon.starts_at && new Date(coupon.starts_at) > new Date()) {
    throw new AppError(400, 'COUPON_NOT_STARTED', 'This privilege code is not yet available.');
  }
  if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
    throw new AppError(400, 'COUPON_EXPIRED', 'This privilege code has expired.');
  }
  if (coupon.usage_limit != null && coupon.used_count >= coupon.usage_limit) {
    throw new AppError(400, 'COUPON_EXHAUSTED', 'This privilege code has reached its redemption limit.');
  }
  if (coupon.usage_limit != null) {
    let activeReservations = 0;
    if (env.isSupabaseConfigured && supabaseAdmin) {
      const { count, error } = await supabaseAdmin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('coupon_code', coupon.code)
        .eq('status', 'pending')
        .in('payment_status', ['pending', 'awaiting_verification'])
        .gt('reservation_expires_at', new Date().toISOString());
      if (error) throw new AppError(500, 'DB_ERROR', error.message);
      activeReservations = count || 0;
    } else {
      activeReservations = countActiveCouponReservations(demoStore, coupon.code);
    }
    if (Number(coupon.used_count) + activeReservations >= Number(coupon.usage_limit)) {
      throw new AppError(400, 'COUPON_EXHAUSTED', 'This privilege code is reserved or has reached its redemption limit.');
    }
  }
  if (subtotal < Number(coupon.min_order_amount)) {
    throw new AppError(
      400,
      'COUPON_MIN_NOT_MET',
      `Minimum order value of ₹${Number(coupon.min_order_amount).toLocaleString('en-IN')} required.`
    );
  }

  let discountAmount = 0;
  if (coupon.discount_type === 'percentage') {
    discountAmount = Math.min(
      subtotal,
      Math.round(((subtotal * Number(coupon.discount_value)) / 100) * 100) / 100
    );
    if (coupon.max_discount_amount) {
      discountAmount = Math.min(discountAmount, Number(coupon.max_discount_amount));
    }
  } else {
    discountAmount = Math.min(Number(coupon.discount_value), subtotal);
  }

  return {
    code: coupon.code,
    description: coupon.description,
    discount_type: coupon.discount_type,
    discount_value: Number(coupon.discount_value),
    discount_amount: discountAmount,
  };
}

export async function previewCheckout({ userId, guestToken, couponCode }) {
  const cart = await getCart({ userId, guestToken });
  let discountAmount = 0;
  let appliedCoupon = null;
  let couponError = null;

  if (couponCode && cart.subtotal > 0) {
    try {
      appliedCoupon = await validateCoupon({ code: couponCode, subtotal: cart.subtotal });
      discountAmount = appliedCoupon.discount_amount;
    } catch (err) {
      couponError = err.message;
    }
  }

  const netMerchandise = Math.max(0, cart.subtotal - discountAmount);
  const shippingFee =
    cart.subtotal > 0 && netMerchandise < env.freeShippingThreshold ? env.standardShippingFee : 0;
  const totalAmount = Math.max(0, netMerchandise + shippingFee);

  return {
    ...cart,
    discount_amount: discountAmount,
    applied_coupon: appliedCoupon,
    coupon_error: couponError,
    shipping_fee: shippingFee,
    total_amount: totalAmount,
  };
}

export async function createOrder({
  userId,
  guestToken,
  customerEmail,
  customerName,
  customerPhone,
  shippingAddress,
  couponCode,
  notes = '',
}) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const cart = await getCart({ userId, guestToken });
    let rpcItems;
    try {
      rpcItems = normalizeOrderItems(cart.items);
    } catch (error) {
      throw new AppError(400, 'INVALID_CART', error.message);
    }

    const { data, error } = await supabaseAdmin.rpc('create_order_atomic', {
      p_user_id: userId,
      p_customer_email: customerEmail,
      p_customer_name: customerName,
      p_customer_phone: customerPhone,
      p_shipping_address: shippingAddress,
      p_coupon_code: couponCode || null,
      p_items: rpcItems,
      p_free_shipping_threshold: env.freeShippingThreshold,
      p_standard_shipping_fee: env.standardShippingFee,
      p_notes: notes,
    });

    if (error) {
      throw new AppError(409, 'ORDER_CREATION_FAILED', "We couldn't place your order. Please try again.");
    }

    await clearCart({ userId, guestToken });
    return getOrderByReference({ orderReference: data.order_reference, userId, email: customerEmail });
  }

  return withCheckoutLock(async () => {
    expireDemoReservations(demoStore);
    const cart = await getCart({ userId, guestToken });
    let lines;
    try {
      lines = normalizeOrderItems(cart.items);
    } catch (error) {
      throw new AppError(400, 'INVALID_CART', error.message);
    }

    let subtotal = 0;
    const resolvedLines = [];
    for (const cartLine of lines) {
      const variant = demoStore.state.product_variants.find(
        (item) => item.id === cartLine.variant_id && item.is_active
      );
      const product = variant
        ? demoStore.state.products.find((item) => item.id === variant.product_id && item.status === 'published')
        : null;
      const inventory = variant
        ? demoStore.state.inventory.find((item) => item.variant_id === variant.id)
        : null;

      if (!variant || !product || !inventory) {
        throw new AppError(409, 'VARIANT_UNAVAILABLE', 'One or more items are no longer available.');
      }
      if (availableStock(inventory) < cartLine.quantity) {
        throw new AppError(
          409,
          'INSUFFICIENT_STOCK',
          `Insufficient stock for ${product.name} (${variant.size} / ${variant.colour}). Available: ${availableStock(inventory)}.`
        );
      }

      const unitPrice = Number(variant.price_override ?? product.base_price);
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        throw new AppError(409, 'INVALID_PRICE', 'One or more items have an invalid price.');
      }
      const lineTotal = Math.round(unitPrice * cartLine.quantity * 100) / 100;
      subtotal = Math.round((subtotal + lineTotal) * 100) / 100;
      const image = demoStore.state.product_images
        .filter((item) => item.product_id === product.id)
        .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.display_order - b.display_order)[0];
      resolvedLines.push({
        product_id: product.id,
        variant_id: variant.id,
        product_name_snapshot: product.name,
        sku_snapshot: variant.sku,
        size_snapshot: variant.size,
        colour_snapshot: variant.colour,
        image_url_snapshot: image?.url || '',
        quantity: cartLine.quantity,
        unit_price: unitPrice,
        line_total: lineTotal,
      });
    }

    let discountAmount = 0;
    let validCouponCode = '';
    if (couponCode && String(couponCode).trim()) {
      const validated = await validateCoupon({ code: couponCode, subtotal });
      discountAmount = validated.discount_amount;
      validCouponCode = validated.code;
      const coupon = demoStore.state.coupons.find(
        (item) => item.code.toUpperCase() === validated.code.toUpperCase()
      );
      if (coupon && !canReserveCoupon(demoStore, coupon)) {
        throw new AppError(400, 'COUPON_EXHAUSTED', 'This privilege code has reached its redemption limit.');
      }
    }

    const netMerchandise = Math.max(0, subtotal - discountAmount);
    const shippingFee = netMerchandise < env.freeShippingThreshold ? env.standardShippingFee : 0;
    const totalAmount = Math.max(0, netMerchandise + shippingFee);
    try {
      reserveDemoInventory(demoStore, resolvedLines);
    } catch (error) {
      throw new AppError(409, 'INSUFFICIENT_STOCK', error.message);
    }

    const now = new Date();
    const reservationExpiresAt = new Date(now.getTime() + 30 * 60_000).toISOString();
    const orderId = crypto.randomUUID();
    const orderReference = `VYBE-${now.getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const order = {
      id: orderId,
      order_reference: orderReference,
      user_id: userId,
      customer_email: customerEmail,
      customer_name: customerName,
      customer_phone: customerPhone,
      currency: 'INR',
      subtotal,
      discount_amount: discountAmount,
      shipping_fee: shippingFee,
      total_amount: totalAmount,
      coupon_code: validCouponCode,
      status: 'pending',
      payment_status: 'pending',
      reservation_expires_at: reservationExpiresAt,
      shipping_address_snapshot: shippingAddress,
      tracking_number: '',
      tracking_carrier: '',
      notes,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    };

    demoStore.state.orders.unshift(order);
    for (const line of resolvedLines) {
      demoStore.state.order_items.push({ id: crypto.randomUUID(), order_id: orderId, ...line });
    }
    demoStore.state.payments.push({
      id: crypto.randomUUID(),
      order_id: orderId,
      provider: 'unconfigured',
      provider_order_id: null,
      provider_reference: '',
      amount: totalAmount,
      currency: 'INR',
      status: 'pending',
      metadata: { mode: 'configuration_required' },
      created_at: now.toISOString(),
    });
    demoStore.save();

    await clearCart({ userId, guestToken });
    return getOrderByReference({ orderReference, userId, email: customerEmail });
  });
}

export async function listUserOrders(userId) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('orders')
      .select('*, order_items(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return data || [];
  }

  return demoStore.state.orders
    .filter((o) => o.user_id === userId)
    .map((o) => ({
      ...o,
      order_items: demoStore.state.order_items.filter((oi) => oi.order_id === o.id),
    }));
}

export async function getOrderByReference({ orderReference, userId, email, isAdmin = false }) {
  let order = null;
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('orders')
      .select('*, order_items(*), payments(provider, provider_reference, amount, currency, status)')
      .eq('order_reference', orderReference)
      .maybeSingle();
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    order = data;
  } else {
    const found = demoStore.state.orders.find((o) => o.order_reference === orderReference);
    if (found) {
      order = {
        ...found,
        order_items: demoStore.state.order_items.filter((oi) => oi.order_id === found.id),
        payments: demoStore.state.payments.filter((p) => p.order_id === found.id),
      };
    }
  }

  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }

  // Enforce strict ownership isolation
  if (!isAdmin) {
    const ownsByUser = userId && order.user_id === userId;
    const ownsByGuestEmail = !order.user_id && email && order.customer_email.toLowerCase() === email.toLowerCase();
    if (!ownsByUser && !ownsByGuestEmail) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to view this order.');
    }
  }

  return order;
}
