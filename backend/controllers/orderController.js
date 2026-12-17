import * as orderService from '../services/orderService.js';
import { assertEmail, sanitizeText } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';

export async function previewCheckout(req, res, next) {
  try {
    if (!req.user?.id) {
      throw new AppError(401, 'UNAUTHORIZED', 'Please sign in to place an order');
    }
    const couponCode = sanitizeText(req.body?.coupon_code || '', 40);
    const summary = await orderService.previewCheckout({
      userId: req.user.id,
      couponCode,
    });
    res.json({ ok: true, data: summary });
  } catch (err) {
    next(err);
  }
}

export async function createOrder(req, res, next) {
  try {
    if (!req.user?.id) {
      throw new AppError(401, 'UNAUTHORIZED', 'Please sign in to place an order');
    }

    const customerEmail = assertEmail(req.user.email);
    const customerName = sanitizeText(req.body?.customer_name || req.user?.fullName, 100);
    const customerPhone = sanitizeText(req.body?.customer_phone, 30);
    const couponCode = sanitizeText(req.body?.coupon_code || '', 40);
    const notes = sanitizeText(req.body?.notes || '', 400);

    const addr = req.body?.shipping_address || {};
    const shippingAddress = {
      full_name: sanitizeText(addr.full_name || customerName, 100),
      phone: sanitizeText(addr.phone || customerPhone, 30),
      line1: sanitizeText(addr.line1, 180),
      line2: sanitizeText(addr.line2 || '', 180),
      city: sanitizeText(addr.city, 80),
      state: sanitizeText(addr.state, 80),
      postal_code: sanitizeText(addr.postal_code, 20),
      country: sanitizeText(addr.country || 'India', 60),
    };

    if (
      !customerName ||
      !customerPhone ||
      !shippingAddress.line1 ||
      !shippingAddress.city ||
      !shippingAddress.state ||
      !shippingAddress.postal_code
    ) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Please complete all required customer contact and delivery address fields.');
    }

    const order = await orderService.createOrder({
      userId: req.user.id,
      customerEmail,
      customerName,
      customerPhone,
      shippingAddress,
      couponCode,
      notes,
    });

    res.status(201).json({
      ok: true,
      data: {
        order,
        payment: {
          configured: false,
          provider: 'unconfigured',
          status: 'pending',
          order_reference: order.order_reference,
          amount: order.total_amount,
          currency: order.currency,
          reservation_expires_at: order.reservation_expires_at,
          note: 'No payment gateway is configured. This order remains unpaid and its stock reservation expires automatically.',
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listOrders(req, res, next) {
  try {
    const orders = await orderService.listUserOrders(req.user.id);
    res.json({ ok: true, data: orders });
  } catch (err) {
    next(err);
  }
}

export async function getOrderDetail(req, res, next) {
  try {
    const orderReference = sanitizeText(req.params.orderReference, 40).toUpperCase();
    const email = req.query.email ? assertEmail(req.query.email) : req.user?.email;
    const order = await orderService.getOrderByReference({
      orderReference,
      userId: req.user?.id || null,
      email,
    });
    res.json({ ok: true, data: order });
  } catch (err) {
    next(err);
  }
}
