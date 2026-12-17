import * as wishlistService from '../services/wishlistService.js';
import { assertUUID } from '../middleware/validate.js';

export async function getWishlist(req, res, next) {
  try {
    const items = await wishlistService.getWishlist(req.user.id);
    res.json({ ok: true, data: items });
  } catch (err) {
    next(err);
  }
}

export async function addWishlistItem(req, res, next) {
  try {
    const productId = assertUUID(req.body?.product_id, 'product_id');
    const variantId = req.body?.variant_id ? assertUUID(req.body.variant_id, 'variant_id') : null;
    const items = await wishlistService.addWishlistItem({
      userId: req.user.id,
      productId,
      variantId,
    });
    res.status(201).json({ ok: true, data: items });
  } catch (err) {
    next(err);
  }
}

export async function removeWishlistItem(req, res, next) {
  try {
    const productId = assertUUID(req.params.productId, 'productId');
    const items = await wishlistService.removeWishlistItem({
      userId: req.user.id,
      productId,
    });
    res.json({ ok: true, data: items });
  } catch (err) {
    next(err);
  }
}

export async function mergeWishlist(req, res, next) {
  try {
    const ids = Array.isArray(req.body?.product_ids) ? req.body.product_ids : [];
    const items = await wishlistService.mergeGuestWishlist({
      userId: req.user.id,
      productIds: ids,
    });
    res.json({ ok: true, data: items });
  } catch (err) {
    next(err);
  }
}
