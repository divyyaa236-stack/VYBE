import { env } from '../config/env.js';
import * as catalogService from '../services/catalogService.js';
import { assertEmail, assertPositiveInt, assertUUID, sanitizeText } from '../middleware/validate.js';

export function getPublicConfig(_req, res) {
  res.json({
    ok: true,
    data: {
      brand: 'VYBE',
      tagline: 'OWN THE MOMENT.',
      currency: env.currency,
      freeShippingThreshold: env.freeShippingThreshold,
      standardShippingFee: env.standardShippingFee,
      dataMode: env.isSupabaseConfigured ? 'supabase' : 'demo_fallback',
      payment: {
        configured: false,
        provider: 'unconfigured',
        mode: 'configuration_required',
        currency: env.currency,
        message: 'No payment gateway is configured. Orders remain unpaid reservations and no payment is collected.',
      },
    },
  });
}

export async function listCategories(_req, res, next) {
  try {
    const categories = await catalogService.listCategories();
    res.json({ ok: true, data: categories });
  } catch (err) {
    next(err);
  }
}

export async function listCollections(_req, res, next) {
  try {
    const collections = await catalogService.listCollections();
    res.json({ ok: true, data: collections });
  } catch (err) {
    next(err);
  }
}

export async function listProducts(req, res, next) {
  try {
    const result = await catalogService.listProducts(req.query);
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getProduct(req, res, next) {
  try {
    const result = await catalogService.getProductBySlugOrId(sanitizeText(req.params.slugOrId, 160));
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function listLooks(_req, res, next) {
  try {
    const looks = await catalogService.listLooks();
    res.json({ ok: true, data: looks });
  } catch (err) {
    next(err);
  }
}

export async function subscribeNewsletter(req, res, next) {
  try {
    const email = assertEmail(req.body?.email);
    const source = sanitizeText(req.body?.source || 'footer_newsletter', 64);
    const result = await catalogService.subscribeNewsletter({ email, source });
    res.status(201).json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function createReview(req, res, next) {
  try {
    const productId = assertUUID(req.params.productId, 'productId');
    const rating = assertPositiveInt(req.body?.rating, 'rating', 5);
    const title = sanitizeText(req.body?.title, 120);
    const body = sanitizeText(req.body?.body, 1200);
    if (!body || body.length < 10) {
      return res.status(400).json({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: 'Please write at least 10 characters in your review.' },
      });
    }
    const authorName = sanitizeText(req.body?.author_name || req.user.fullName || 'VYBE Client', 80);
    const review = await catalogService.createReview({
      productId,
      userId: req.user.id,
      authorName,
      rating,
      title,
      body,
    });
    res.status(201).json({ ok: true, data: review });
  } catch (err) {
    next(err);
  }
}
