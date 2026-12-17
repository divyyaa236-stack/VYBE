import * as adminService from '../services/adminService.js';
import * as catalogService from '../services/catalogService.js';
import { assertNonNegativeNumber, assertUUID, sanitizeText } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';

export async function getOverview(_req, res, next) {
  try {
    const data = await adminService.getDashboardOverview();
    res.json({ ok: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listProducts(req, res, next) {
  try {
    const data = await catalogService.listProducts({
      ...req.query,
      limit: 100,
      includeDrafts: true,
    });
    res.json({ ok: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createProduct(req, res, next) {
  try {
    const name = sanitizeText(req.body?.name, 140);
    const description = sanitizeText(req.body?.description, 2000);
    const category_id = assertUUID(req.body?.category_id, 'category_id');
    const base_price = assertNonNegativeNumber(req.body?.base_price, 'base_price');
    if (!name || !description) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Product name and description are required.');
    }

    const created = await adminService.adminCreateProduct({
      name,
      slug: sanitizeText(req.body?.slug || '', 140),
      subtitle: sanitizeText(req.body?.subtitle || '', 200),
      description,
      category_id,
      collection_id: req.body?.collection_id ? assertUUID(req.body.collection_id, 'collection_id') : null,
      base_price,
      compare_at_price: req.body?.compare_at_price
        ? assertNonNegativeNumber(req.body.compare_at_price, 'compare_at_price')
        : null,
      status: ['draft', 'published', 'archived'].includes(req.body?.status) ? req.body.status : 'published',
      is_new_arrival: Boolean(req.body?.is_new_arrival),
      is_featured: Boolean(req.body?.is_featured),
      material_info: sanitizeText(req.body?.material_info || '', 500),
      fit_info: sanitizeText(req.body?.fit_info || '', 500),
      care_info: sanitizeText(req.body?.care_info || '', 500),
      image_url: sanitizeText(req.body?.image_url || '', 300),
      initial_variant: req.body?.initial_variant || null,
    });
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    next(err);
  }
}

export async function updateProduct(req, res, next) {
  try {
    const productId = assertUUID(req.params.productId, 'productId');
    const allowed = {};
    if (req.body?.name !== undefined) allowed.name = sanitizeText(req.body.name, 140);
    if (req.body?.subtitle !== undefined) allowed.subtitle = sanitizeText(req.body.subtitle, 200);
    if (req.body?.description !== undefined) allowed.description = sanitizeText(req.body.description, 2000);
    if (req.body?.base_price !== undefined) allowed.base_price = assertNonNegativeNumber(req.body.base_price, 'base_price');
    if (req.body?.compare_at_price !== undefined) {
      allowed.compare_at_price = req.body.compare_at_price === null ? null : assertNonNegativeNumber(req.body.compare_at_price, 'compare_at_price');
    }
    if (req.body?.category_id !== undefined) allowed.category_id = assertUUID(req.body.category_id, 'category_id');
    if (req.body?.status !== undefined && ['draft', 'published', 'archived'].includes(req.body.status)) {
      allowed.status = req.body.status;
    }
    if (req.body?.is_new_arrival !== undefined) allowed.is_new_arrival = Boolean(req.body.is_new_arrival);
    if (req.body?.is_featured !== undefined) allowed.is_featured = Boolean(req.body.is_featured);

    const updated = await adminService.adminUpdateProduct(productId, allowed);
    res.json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteProduct(req, res, next) {
  try {
    const productId = assertUUID(req.params.productId, 'productId');
    const result = await adminService.adminDeleteProduct(productId);
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function upsertVariant(req, res, next) {
  try {
    const productId = assertUUID(req.params.productId, 'productId');
    const sku = sanitizeText(req.body?.sku, 64);
    const size = sanitizeText(req.body?.size, 24);
    const colour = sanitizeText(req.body?.colour, 40);
    const colour_hex = sanitizeText(req.body?.colour_hex || '#171615', 16);
    if (!sku || !size || !colour) {
      throw new AppError(400, 'VALIDATION_ERROR', 'SKU, size, and colour are required.');
    }
    const result = await adminService.adminUpsertVariant(productId, {
      sku,
      size,
      colour,
      colour_hex,
      stock: req.body?.stock ?? 0,
    });
    res.status(201).json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function updateInventory(req, res, next) {
  try {
    const variantId = assertUUID(req.params.variantId, 'variantId');
    const result = await adminService.adminUpdateInventory(variantId, req.body?.quantity);
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function uploadProductImage(req, res, next) {
  try {
    const productId = assertUUID(req.params.productId, 'productId');
    const result = await adminService.adminUploadProductImage({
      productId,
      file: req.file,
      altText: sanitizeText(req.body?.alt_text || '', 200),
      colourTag: sanitizeText(req.body?.colour_tag || '', 40),
      displayOrder: Number(req.body?.display_order || 1),
      isPrimary: req.body?.is_primary === 'true' || req.body?.is_primary === true,
    });
    res.status(201).json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function reorderImages(req, res, next) {
  try {
    const productId = assertUUID(req.params.productId, 'productId');
    const result = await adminService.adminReorderProductImages(productId, req.body?.ordered_ids);
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function listOrders(_req, res, next) {
  try {
    const orders = await adminService.adminListOrders();
    res.json({ ok: true, data: orders });
  } catch (err) {
    next(err);
  }
}

export async function updateOrderStatus(req, res, next) {
  try {
    const orderId = assertUUID(req.params.orderId, 'orderId');
    const result = await adminService.adminUpdateOrderStatus(orderId, {
      status: sanitizeText(req.body?.status, 32),
      tracking_number: req.body?.tracking_number !== undefined ? sanitizeText(req.body.tracking_number, 80) : undefined,
      tracking_carrier: req.body?.tracking_carrier !== undefined ? sanitizeText(req.body.tracking_carrier, 80) : undefined,
      adminUserId: req.user.id,
      note: sanitizeText(req.body?.note || '', 240),
    });
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function listCoupons(_req, res, next) {
  try {
    const coupons = await adminService.adminListCoupons();
    res.json({ ok: true, data: coupons });
  } catch (err) {
    next(err);
  }
}

export async function createCoupon(req, res, next) {
  try {
    const result = await adminService.adminCreateCoupon(req.body);
    res.status(201).json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function listTaxonomy(_req, res, next) {
  try {
    const result = await adminService.adminListCategoriesAndCollections();
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function createCategory(req, res, next) {
  try {
    const name = sanitizeText(req.body?.name, 80);
    if (!name) throw new AppError(400, 'VALIDATION_ERROR', 'Category name is required.');
    const result = await adminService.adminCreateCategory({
      name,
      description: sanitizeText(req.body?.description || '', 300),
    });
    res.status(201).json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function createCollection(req, res, next) {
  try {
    const name = sanitizeText(req.body?.name, 80);
    if (!name) throw new AppError(400, 'VALIDATION_ERROR', 'Collection name is required.');
    const result = await adminService.adminCreateCollection({
      name,
      subtitle: sanitizeText(req.body?.subtitle || '', 160),
      description: sanitizeText(req.body?.description || '', 400),
      banner_image_url: sanitizeText(req.body?.banner_image_url || '', 300),
    });
    res.status(201).json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function listCustomers(_req, res, next) {
  try {
    const customers = await adminService.adminListCustomers();
    res.json({ ok: true, data: customers });
  } catch (err) {
    next(err);
  }
}
