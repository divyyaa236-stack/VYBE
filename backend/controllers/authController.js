import * as authService from '../services/authService.js';
import * as cartService from '../services/cartService.js';
import * as wishlistService from '../services/wishlistService.js';
import { verifyDemoToken } from '../services/demoStoreService.js';
import { assertEmail, sanitizeText } from '../middleware/validate.js';

export async function register(req, res, next) {
  try {
    const email = assertEmail(req.body?.email);
    const fullName = sanitizeText(req.body?.full_name, 100);
    const password = String(req.body?.password || '');

    const result = await authService.registerCustomer({ email, password, fullName });

    // Merge guest cart/wishlist if a token was issued immediately
    if (result.user?.id && req.guestToken) {
      await cartService.mergeGuestCart({ userId: result.user.id, guestToken: req.guestToken });
    }
    if (result.user?.id && Array.isArray(req.body?.guest_wishlist_ids)) {
      await wishlistService.mergeGuestWishlist({
        userId: result.user.id,
        productIds: req.body.guest_wishlist_ids,
      });
    }

    res.status(201).json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email = assertEmail(req.body?.email);
    const password = String(req.body?.password || '');

    const result = await authService.loginCustomer({ email, password });

    if (result.user?.id && req.guestToken) {
      await cartService.mergeGuestCart({ userId: result.user.id, guestToken: req.guestToken });
    }
    if (result.user?.id && Array.isArray(req.body?.guest_wishlist_ids)) {
      await wishlistService.mergeGuestWishlist({
        userId: result.user.id,
        productIds: req.body.guest_wishlist_ids,
      });
    }

    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function recoverPassword(req, res, next) {
  try {
    const email = assertEmail(req.body?.email);
    const redirectTo = sanitizeText(req.body?.redirect_to || '', 300);
    const result = await authService.requestPasswordReset({ email, redirectTo });
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function updatePassword(req, res, next) {
  try {
    const newPassword = String(req.body?.password || '');
    const resetToken = sanitizeText(req.body?.reset_token || '', 500);
    let userId = req.user?.id || null;

    if (!userId && resetToken) {
      const payload = verifyDemoToken(resetToken);
      if (payload?.purpose === 'reset') userId = payload.id;
    }

    if (!userId && !req.accessToken) {
      return res.status(401).json({
        ok: false,
        error: { code: 'UNAUTHORIZED', message: 'Valid session or reset token required.' },
      });
    }

    const result = await authService.updatePassword({
      accessToken: req.accessToken,
      userId,
      newPassword,
    });
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export function getSession(req, res) {
  res.json({
    ok: true,
    data: {
      authenticated: Boolean(req.user),
      user: req.user || null,
    },
  });
}
