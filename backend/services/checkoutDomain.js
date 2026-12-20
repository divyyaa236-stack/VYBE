import crypto from 'crypto';
import { AppError } from '../middleware/errorHandler.js';

let checkoutQueue = Promise.resolve();

export function normalizeOrderItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new TypeError('Cart cannot be empty.');
  }

  const grouped = new Map();
  for (const item of items) {
    const variantId = String(item?.variant_id || '').trim();
    const quantity = Number(item?.quantity);
    if (!variantId || !Number.isInteger(quantity) || quantity <= 0) {
      throw new TypeError('Invalid variant or quantity.');
    }

    const total = (grouped.get(variantId) || 0) + quantity;
    if (total > 20) throw new RangeError('Quantity per variant cannot exceed 20.');
    grouped.set(variantId, total);
  }

  return [...grouped.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([variant_id, quantity]) => ({ variant_id, quantity }));
}

export function hashGuestToken(token) {
  if (!token) return null;
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function availableStock(inventory) {
  return Math.max(0, Number(inventory?.quantity || 0) - Number(inventory?.reserved_quantity || 0));
}

export function withCheckoutLock(operation) {
  const previous = checkoutQueue;
  let release;
  checkoutQueue = new Promise((resolve) => {
    release = resolve;
  });

  return previous.then(operation).finally(release);
}

function isUnpaid(order) {
  return ['pending', 'awaiting_verification'].includes(order.payment_status);
}

export function countActiveCouponReservations(store, code, now = Date.now()) {
  if (!code) return 0;
  const normalizedCode = String(code).toUpperCase();
  return store.state.orders.filter((order) =>
    isUnpaid(order) &&
    order.status === 'pending' &&
    String(order.coupon_code || '').toUpperCase() === normalizedCode &&
    order.reservation_expires_at &&
    new Date(order.reservation_expires_at).getTime() > now
  ).length;
}

export function canReserveCoupon(store, coupon, now = Date.now()) {
  if (coupon?.usage_limit == null) return true;
  return Number(coupon.used_count) + countActiveCouponReservations(store, coupon.code, now) <
    Number(coupon.usage_limit);
}

export function expireDemoReservations(store, now = Date.now()) {
  let expiredCount = 0;
  for (const order of store.state.orders) {
    if (
      !isUnpaid(order) ||
      !order.reservation_expires_at ||
      new Date(order.reservation_expires_at).getTime() > now
    ) {
      continue;
    }

    // Aggregate order items by variant so duplicate lines release the full
    // reserved quantity. Math.max(0, ...) guarantees reserved_quantity never
    // drops below zero even if data is inconsistent.
    const reservedByVariant = new Map();
    for (const line of store.state.order_items.filter((item) => item.order_id === order.id)) {
      if (!line.variant_id) continue;
      reservedByVariant.set(
        line.variant_id,
        (reservedByVariant.get(line.variant_id) || 0) + Number(line.quantity)
      );
    }
    for (const [variantId, qty] of reservedByVariant) {
      const inventory = store.state.inventory.find((item) => item.variant_id === variantId);
      if (inventory) {
        inventory.reserved_quantity = Math.max(0, inventory.reserved_quantity - qty);
      }
    }

    order.status = 'cancelled';
    order.payment_status = 'failed';
    order.updated_at = new Date(now).toISOString();
    for (const payment of store.state.payments.filter((item) => item.order_id === order.id)) {
      if (payment.status === 'pending' || payment.status === 'authorized') payment.status = 'failed';
    }
    expiredCount += 1;
  }

  if (expiredCount) store.save();
  return expiredCount;
}

export function reserveDemoInventory(store, lines) {
  for (const line of lines) {
    const inventory = store.state.inventory.find((item) => item.variant_id === line.variant_id);
    if (!inventory || availableStock(inventory) < line.quantity) {
      throw new Error(`Insufficient available stock for variant ${line.variant_id}.`);
    }
  }
  for (const line of lines) {
    const inventory = store.state.inventory.find((item) => item.variant_id === line.variant_id);
    inventory.reserved_quantity += line.quantity;
  }
}

export function captureDemoReservation(store, order, now = Date.now()) {
  if (order.payment_status === 'paid') return false;
  if (
    !isUnpaid(order) ||
    !order.reservation_expires_at ||
    new Date(order.reservation_expires_at).getTime() <= now
  ) {
    return false;
  }

  const lines = store.state.order_items.filter((item) => item.order_id === order.id);
  for (const line of lines) {
    const inventory = store.state.inventory.find((item) => item.variant_id === line.variant_id);
    if (!inventory || inventory.quantity < line.quantity || inventory.reserved_quantity < line.quantity) {
      throw new Error(`Reservation inventory is inconsistent for order ${order.id}.`);
    }
  }
  const coupon = store.state.coupons.find(
    (item) => item.code.toUpperCase() === String(order.coupon_code || '').toUpperCase()
  );
  if (coupon?.usage_limit != null && coupon.used_count >= coupon.usage_limit) {
    throw new Error('Coupon usage limit changed before payment capture.');
  }
  for (const line of lines) {
    const inventory = store.state.inventory.find((item) => item.variant_id === line.variant_id);
    inventory.quantity -= line.quantity;
    inventory.reserved_quantity -= line.quantity;
  }
  if (coupon) coupon.used_count += 1;
  order.payment_status = 'paid';
  order.status = 'confirmed';
  order.updated_at = new Date(now).toISOString();
  return true;
}

export function assertOrderOwnership(order, { userId, guestToken }) {
  if (userId && order?.user_id === userId) return;
  const submittedHash = hashGuestToken(guestToken);
  if (!order?.user_id && submittedHash && order?.guest_token_hash === submittedHash) return;
  throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
}
