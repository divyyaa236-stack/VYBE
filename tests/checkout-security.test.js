import assert from 'node:assert/strict';
import test from 'node:test';
import {
  availableStock,
  canReserveCoupon,
  captureDemoReservation,
  countActiveCouponReservations,
  expireDemoReservations,
  hashGuestToken,
  normalizeOrderItems,
  reserveDemoInventory,
  withCheckoutLock,
} from '../backend/services/checkoutDomain.js';
import { assertOrderOwnership } from '../backend/services/checkoutDomain.js';

function makeStore({ stock = 5, reserved = 0, usedCount = 0, usageLimit = 1 } = {}) {
  const order = {
    id: 'order-1',
    coupon_code: 'MOMENT15',
    status: 'pending',
    payment_status: 'pending',
    reservation_expires_at: new Date(Date.now() + 60_000).toISOString(),
    updated_at: new Date().toISOString(),
  };
  return {
    state: {
      orders: [order],
      order_items: [{ order_id: order.id, variant_id: 'variant-1', quantity: 1 }],
      inventory: [{ variant_id: 'variant-1', quantity: stock, reserved_quantity: reserved }],
      payments: [{ order_id: order.id, status: 'pending' }],
      coupons: [{ code: 'MOMENT15', used_count: usedCount, usage_limit: usageLimit }],
    },
    save() {},
  };
}

test('duplicate variant IDs consolidate before quantity validation', () => {
  assert.deepEqual(
    normalizeOrderItems([
      { variant_id: 'variant-b', quantity: 2 },
      { variant_id: 'variant-a', quantity: 1 },
      { variant_id: 'variant-b', quantity: 3 },
    ]),
    [
      { variant_id: 'variant-a', quantity: 1 },
      { variant_id: 'variant-b', quantity: 5 },
    ]
  );
  assert.throws(
    () => normalizeOrderItems([{ variant_id: 'variant-a', quantity: 12 }, { variant_id: 'variant-a', quantity: 9 }]),
    /cannot exceed 20/
  );
});

test('available inventory excludes reserved stock and concurrent reservations cannot oversell', async () => {
  const store = makeStore({ stock: 5, reserved: 3 });
  assert.equal(availableStock(store.state.inventory[0]), 2);

  const reserve = (quantity) =>
    withCheckoutLock(async () => {
      await Promise.resolve();
      reserveDemoInventory(store, [{ variant_id: 'variant-1', quantity }]);
    });

  const results = await Promise.allSettled([reserve(2), reserve(1)]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(store.state.inventory[0].reserved_quantity, 5);
  assert.equal(availableStock(store.state.inventory[0]), 0);
});

test('coupon reservations count against concurrent usage slots until expiry', () => {
  const store = makeStore({ usedCount: 0, usageLimit: 1 });
  assert.equal(countActiveCouponReservations(store, 'moment15'), 1);
  assert.equal(canReserveCoupon(store, store.state.coupons[0]), false);
  store.state.orders[0].reservation_expires_at = new Date(Date.now() - 1).toISOString();
  assert.equal(countActiveCouponReservations(store, 'MOMENT15'), 0);
  assert.equal(canReserveCoupon(store, store.state.coupons[0]), true);
  store.state.coupons[0].used_count = 1;
  assert.equal(canReserveCoupon(store, store.state.coupons[0]), false);
});

test('unpaid order expiry releases reserved stock without consuming coupon usage', () => {
  const store = makeStore({ stock: 5, reserved: 1 });
  const now = Date.now() + 120_000;
  assert.equal(expireDemoReservations(store, now), 1);
  assert.equal(store.state.inventory[0].quantity, 5);
  assert.equal(store.state.inventory[0].reserved_quantity, 0);
  assert.equal(store.state.orders[0].status, 'cancelled');
  assert.equal(store.state.orders[0].payment_status, 'failed');
  assert.equal(store.state.coupons[0].used_count, 0);
  assert.equal(store.state.payments[0].status, 'failed');
  assert.equal(expireDemoReservations(store, now), 0);
});

test('a verified capture consumes only its active reservation and increments coupon usage once', () => {
  const store = makeStore({ stock: 5, reserved: 1 });
  const order = store.state.orders[0];
  assert.equal(captureDemoReservation(store, order), true);
  assert.equal(store.state.inventory[0].quantity, 4);
  assert.equal(store.state.inventory[0].reserved_quantity, 0);
  assert.equal(store.state.coupons[0].used_count, 1);
  assert.equal(order.status, 'confirmed');
  assert.equal(captureDemoReservation(store, order), false);
  assert.equal(store.state.coupons[0].used_count, 1);
});

test('capture cannot exceed a coupon limit changed after a stock reservation', () => {
  const store = makeStore({ stock: 5, reserved: 1, usedCount: 1, usageLimit: 1 });
  assert.throws(() => captureDemoReservation(store, store.state.orders[0]), /usage limit changed/);
  assert.equal(store.state.inventory[0].quantity, 5);
  assert.equal(store.state.inventory[0].reserved_quantity, 1);
  assert.equal(store.state.orders[0].payment_status, 'pending');
});

test('guest ownership tokens are stored as non-reversible hashes', () => {
  assert.notEqual(hashGuestToken('guest-session'), 'guest-session');
  assert.equal(hashGuestToken('guest-session'), hashGuestToken('guest-session'));
  assert.equal(hashGuestToken(''), null);
});

test('payment verification enforces authenticated customer and guest-token ownership', () => {
  const memberOrder = { user_id: 'user-1', guest_token_hash: null };
  assert.doesNotThrow(() => assertOrderOwnership(memberOrder, { userId: 'user-1' }));
  assert.throws(() => assertOrderOwnership(memberOrder, { userId: 'user-2' }), { code: 'ORDER_NOT_FOUND' });

  const guestOrder = { user_id: null, guest_token_hash: hashGuestToken('guest-session') };
  assert.doesNotThrow(() => assertOrderOwnership(guestOrder, { guestToken: 'guest-session' }));
  assert.throws(() => assertOrderOwnership(guestOrder, { guestToken: 'other-session' }), {
    code: 'ORDER_NOT_FOUND',
  });
}
