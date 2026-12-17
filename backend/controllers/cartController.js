import * as cartService from '../services/cartService.js';
import { assertPositiveInt, assertUUID } from '../middleware/validate.js';

export async function getCart(req, res, next) {
  try {
    const cart = await cartService.getCart({
      userId: req.user?.id || null,
      guestToken: req.guestToken,
    });
    res.json({ ok: true, data: cart });
  } catch (err) {
    next(err);
  }
}

export async function addItem(req, res, next) {
  try {
    const variantId = assertUUID(req.body?.variant_id, 'variant_id');
    const quantity = assertPositiveInt(req.body?.quantity ?? 1, 'quantity', 20);
    const cart = await cartService.addCartItem({
      userId: req.user?.id || null,
      guestToken: req.guestToken,
      variantId,
      quantity,
    });
    res.status(201).json({ ok: true, data: cart });
  } catch (err) {
    next(err);
  }
}

export async function addLookBundle(req, res, next) {
  try {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = rawItems.map((entry) => ({
      variantId: assertUUID(entry.variant_id, 'variant_id'),
      quantity: assertPositiveInt(entry.quantity ?? 1, 'quantity', 20),
    }));
    const cart = await cartService.addCompleteLookToCart({
      userId: req.user?.id || null,
      guestToken: req.guestToken,
      items,
    });
    res.status(201).json({ ok: true, data: cart });
  } catch (err) {
    next(err);
  }
}

export async function updateItem(req, res, next) {
  try {
    const itemId = assertUUID(req.params.itemId, 'itemId');
    const quantity = assertPositiveInt(req.body?.quantity, 'quantity', 20);
    const cart = await cartService.updateCartItem({
      userId: req.user?.id || null,
      guestToken: req.guestToken,
      itemId,
      quantity,
    });
    res.json({ ok: true, data: cart });
  } catch (err) {
    next(err);
  }
}

export async function removeItem(req, res, next) {
  try {
    const itemId = assertUUID(req.params.itemId, 'itemId');
    const cart = await cartService.removeCartItem({
      userId: req.user?.id || null,
      guestToken: req.guestToken,
      itemId,
    });
    res.json({ ok: true, data: cart });
  } catch (err) {
    next(err);
  }
}
