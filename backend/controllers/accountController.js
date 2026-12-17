import * as accountService from '../services/accountService.js';
import { assertUUID, sanitizeText } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';

export async function getProfile(req, res, next) {
  try {
    const profile = await accountService.getProfile(req.user.id);
    res.json({ ok: true, data: profile });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const full_name = sanitizeText(req.body?.full_name, 100);
    const phone = sanitizeText(req.body?.phone, 30);
    const preferred_size = sanitizeText(req.body?.preferred_size, 16);
    const profile = await accountService.updateProfile(req.user.id, {
      full_name,
      phone,
      preferred_size,
    });
    res.json({ ok: true, data: profile });
  } catch (err) {
    next(err);
  }
}

export async function listAddresses(req, res, next) {
  try {
    const addresses = await accountService.listAddresses(req.user.id);
    res.json({ ok: true, data: addresses });
  } catch (err) {
    next(err);
  }
}

function validateAddressPayload(body) {
  const full_name = sanitizeText(body?.full_name, 100);
  const phone = sanitizeText(body?.phone, 30);
  const line1 = sanitizeText(body?.line1, 180);
  const city = sanitizeText(body?.city, 80);
  const state = sanitizeText(body?.state, 80);
  const postal_code = sanitizeText(body?.postal_code, 20);

  if (!full_name || !phone || !line1 || !city || !state || !postal_code) {
    throw new AppError(400, 'VALIDATION_ERROR', 'All required address fields must be completed.');
  }

  return {
    label: sanitizeText(body?.label || 'Home', 40),
    full_name,
    phone,
    line1,
    line2: sanitizeText(body?.line2 || '', 180),
    city,
    state,
    postal_code,
    country: sanitizeText(body?.country || 'India', 60),
    is_default: Boolean(body?.is_default),
  };
}

export async function createAddress(req, res, next) {
  try {
    const payload = validateAddressPayload(req.body);
    const created = await accountService.createAddress(req.user.id, payload);
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    next(err);
  }
}

export async function updateAddress(req, res, next) {
  try {
    const addressId = assertUUID(req.params.addressId, 'addressId');
    const payload = validateAddressPayload(req.body);
    const updated = await accountService.updateAddress(req.user.id, addressId, payload);
    res.json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteAddress(req, res, next) {
  try {
    const addressId = assertUUID(req.params.addressId, 'addressId');
    const result = await accountService.deleteAddress(req.user.id, addressId);
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}
