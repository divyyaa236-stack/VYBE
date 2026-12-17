import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoStore } from './demoStoreService.js';
import { listProducts, listCategories, listCollections } from './catalogService.js';
import { AppError } from '../middleware/errorHandler.js';
import { slugify } from '../middleware/validate.js';

export async function getDashboardOverview() {
  const { items: allProducts } = await listProducts({ limit: 100, includeDrafts: true });
  const lowStockVariants = [];
  for (const p of allProducts) {
    for (const v of p.variants) {
      if (v.stock <= 3) {
        lowStockVariants.push({
          product_name: p.name,
          sku: v.sku,
          size: v.size,
          colour: v.colour,
          stock: v.stock,
        });
      }
    }
  }

  let orders = [];
  let customerCount = 0;

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data: ordRows } = await supabaseAdmin.from('orders').select('total_amount, status, payment_status, created_at');
    orders = ordRows || [];
    const { count } = await supabaseAdmin.from('profiles').select('*', { count: 'exact', head: true });
    customerCount = count || 0;
  } else {
    orders = demoStore.state.orders;
    customerCount = demoStore.state.users.filter((u) => u.role === 'customer').length;
  }

  const totalRevenue = orders
    .filter((o) => o.payment_status === 'paid')
    .reduce((sum, o) => sum + Number(o.total_amount), 0);

  return {
    total_products: allProducts.length,
    published_products: allProducts.filter((p) => p.status === 'published').length,
    total_orders: orders.length,
    total_revenue: totalRevenue,
    currency: 'INR',
    customer_count: customerCount,
    low_stock_count: lowStockVariants.length,
    low_stock_variants: lowStockVariants.slice(0, 10),
  };
}

export async function adminCreateProduct(payload) {
  const slug = slugify(payload.slug || payload.name);
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data: prod, error } = await supabaseAdmin
      .from('products')
      .insert({
        name: payload.name,
        slug,
        subtitle: payload.subtitle || '',
        description: payload.description,
        category_id: payload.category_id,
        collection_id: payload.collection_id || null,
        base_price: payload.base_price,
        compare_at_price: payload.compare_at_price || null,
        status: payload.status || 'published',
        is_new_arrival: Boolean(payload.is_new_arrival),
        is_featured: Boolean(payload.is_featured),
        material_info: payload.material_info || '',
        fit_info: payload.fit_info || '',
        care_info: payload.care_info || '',
      })
      .select()
      .single();
    if (error) throw new AppError(400, 'CREATE_PRODUCT_ERROR', error.message);

    if (payload.initial_variant) {
      const { data: variant, error: vErr } = await supabaseAdmin
        .from('product_variants')
        .insert({
          product_id: prod.id,
          sku: payload.initial_variant.sku,
          size: payload.initial_variant.size,
          colour: payload.initial_variant.colour,
          colour_hex: payload.initial_variant.colour_hex || '#171615',
        })
        .select()
        .single();
      if (vErr) throw new AppError(400, 'VARIANT_ERROR', vErr.message);

      await supabaseAdmin.from('inventory').insert({
        variant_id: variant.id,
        quantity: Number(payload.initial_variant.stock || 0),
      });
    }
    return prod;
  }

  if (demoStore.state.products.some((p) => p.slug === slug)) {
    throw new AppError(409, 'DUPLICATE_SLUG', 'A product with this slug already exists.');
  }

  const productId = crypto.randomUUID();
  const product = {
    id: productId,
    name: payload.name,
    slug,
    subtitle: payload.subtitle || '',
    description: payload.description,
    category_id: payload.category_id,
    collection_id: payload.collection_id || null,
    base_price: Number(payload.base_price),
    compare_at_price: payload.compare_at_price ? Number(payload.compare_at_price) : null,
    currency: 'INR',
    status: payload.status || 'published',
    is_new_arrival: Boolean(payload.is_new_arrival),
    is_featured: Boolean(payload.is_featured),
    material_info: payload.material_info || '',
    fit_info: payload.fit_info || '',
    care_info: payload.care_info || '',
    delivery_info: 'Complimentary insured courier across India on orders over ₹15,000.',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  demoStore.state.products.unshift(product);

  if (payload.initial_variant) {
    const variantId = crypto.randomUUID();
    demoStore.state.product_variants.push({
      id: variantId,
      product_id: productId,
      sku: payload.initial_variant.sku,
      size: payload.initial_variant.size,
      colour: payload.initial_variant.colour,
      colour_hex: payload.initial_variant.colour_hex || '#171615',
      price_override: null,
      is_active: true,
    });
    demoStore.state.inventory.push({
      id: crypto.randomUUID(),
      variant_id: variantId,
      quantity: Math.max(0, Number(payload.initial_variant.stock || 0)),
      reserved_quantity: 0,
      low_stock_threshold: 3,
      updated_at: new Date().toISOString(),
    });
  }

  if (payload.image_url) {
    demoStore.state.product_images.push({
      id: crypto.randomUUID(),
      product_id: productId,
      colour_tag: payload.initial_variant?.colour || '',
      url: payload.image_url,
      alt_text: payload.name,
      display_order: 1,
      is_primary: true,
    });
  }

  demoStore.save();
  return product;
}

export async function adminUpdateProduct(productId, payload) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('products')
      .update(payload)
      .eq('id', productId)
      .select()
      .maybeSingle();
    if (error) throw new AppError(400, 'UPDATE_PRODUCT_ERROR', error.message);
    if (!data) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
    return data;
  }

  const product = demoStore.state.products.find((p) => p.id === productId);
  if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  Object.assign(product, payload, { updated_at: new Date().toISOString() });
  demoStore.save();
  return product;
}

export async function adminDeleteProduct(productId) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { error } = await supabaseAdmin.from('products').delete().eq('id', productId);
    if (error) throw new AppError(400, 'DELETE_PRODUCT_ERROR', error.message);
    return { deleted: true };
  }

  const before = demoStore.state.products.length;
  demoStore.state.products = demoStore.state.products.filter((p) => p.id !== productId);
  if (demoStore.state.products.length === before) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  }
  demoStore.save();
  return { deleted: true };
}

export async function adminUpsertVariant(productId, { sku, size, colour, colour_hex, stock }) {
  const qty = Number(stock);
  if (!Number.isInteger(qty) || qty < 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Stock quantity cannot be negative.');
  }

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data: existingVariant, error: existingVariantError } = await supabaseAdmin
      .from('product_variants')
      .select('id')
      .eq('sku', sku)
      .maybeSingle();
    if (existingVariantError) throw new AppError(500, 'DB_ERROR', existingVariantError.message);
    if (existingVariant) {
      const { data: currentInventory, error: inventoryReadError } = await supabaseAdmin
        .from('inventory')
        .select('reserved_quantity')
        .eq('variant_id', existingVariant.id)
        .maybeSingle();
      if (inventoryReadError) throw new AppError(500, 'DB_ERROR', inventoryReadError.message);
      if (currentInventory && qty < currentInventory.reserved_quantity) {
        throw new AppError(409, 'RESERVED_STOCK_CONFLICT', 'Stock cannot be set below the quantity already reserved.');
      }
    }

    const { data: variant, error } = await supabaseAdmin
      .from('product_variants')
      .upsert(
        { product_id: productId, sku, size, colour, colour_hex: colour_hex || '#171615', is_active: true },
        { onConflict: 'sku' }
      )
      .select()
      .single();
    if (error) throw new AppError(400, 'VARIANT_ERROR', error.message);

    const { error: inventoryError } = await supabaseAdmin
      .from('inventory')
      .upsert({ variant_id: variant.id, quantity: qty }, { onConflict: 'variant_id' });
    if (inventoryError) {
      const status = inventoryError.code === '23514' ? 409 : 400;
      throw new AppError(status, 'INVENTORY_ERROR', inventoryError.message);
    }
    return { ...variant, stock: qty };
  }

  let variant = demoStore.state.product_variants.find((v) => v.sku === sku);
  if (!variant) {
    variant = {
      id: crypto.randomUUID(),
      product_id: productId,
      sku,
      size,
      colour,
      colour_hex: colour_hex || '#171615',
      price_override: null,
      is_active: true,
    };
    demoStore.state.product_variants.push(variant);
    demoStore.state.inventory.push({
      id: crypto.randomUUID(),
      variant_id: variant.id,
      quantity: qty,
      reserved_quantity: 0,
      low_stock_threshold: 3,
      updated_at: new Date().toISOString(),
    });
  } else {
    const inv = demoStore.state.inventory.find((i) => i.variant_id === variant.id);
    if (inv && qty < inv.reserved_quantity) {
      throw new AppError(409, 'RESERVED_STOCK_CONFLICT', 'Stock cannot be set below the quantity already reserved.');
    }
    variant.size = size;
    variant.colour = colour;
    variant.colour_hex = colour_hex || variant.colour_hex;
    if (inv) inv.quantity = qty;
  }
  demoStore.save();
  return { ...variant, stock: qty };
}

export async function adminUpdateInventory(variantId, quantity) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Inventory quantity cannot be negative.');
  }

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data: current, error: readError } = await supabaseAdmin
      .from('inventory')
      .select('reserved_quantity')
      .eq('variant_id', variantId)
      .maybeSingle();
    if (readError) throw new AppError(500, 'DB_ERROR', readError.message);
    if (!current) throw new AppError(404, 'VARIANT_NOT_FOUND', 'Variant inventory record not found.');
    if (qty < current.reserved_quantity) {
      throw new AppError(409, 'RESERVED_STOCK_CONFLICT', 'Stock cannot be set below the quantity already reserved.');
    }
    const { data, error } = await supabaseAdmin
      .from('inventory')
      .update({ quantity: qty })
      .eq('variant_id', variantId)
      .select()
      .maybeSingle();
    if (error) {
      const status = error.code === '23514' ? 409 : 400;
      throw new AppError(status, 'INVENTORY_ERROR', error.message);
    }
    if (!data) throw new AppError(404, 'VARIANT_NOT_FOUND', 'Variant inventory record not found.');
    return data;
  }

  const inv = demoStore.state.inventory.find((i) => i.variant_id === variantId);
  if (!inv) throw new AppError(404, 'VARIANT_NOT_FOUND', 'Variant inventory record not found.');
  if (qty < inv.reserved_quantity) {
    throw new AppError(409, 'RESERVED_STOCK_CONFLICT', 'Stock cannot be set below the quantity already reserved.');
  }
  inv.quantity = qty;
  inv.updated_at = new Date().toISOString();
  demoStore.save();
  return inv;
}

export async function adminUploadProductImage({ productId, file, altText, colourTag = '', displayOrder = 1, isPrimary = false }) {
  if (!file) throw new AppError(400, 'VALIDATION_ERROR', 'Image file is required.');

  const ext = path.extname(file.originalname || '.webp') || '.webp';
  const safeName = `${productId}-${Date.now()}${ext}`;
  let publicUrl = '';
  let storagePath = `products/${safeName}`;

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { error: upErr } = await supabaseAdmin.storage
      .from(env.supabaseStorageBucket)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: true,
      });
    if (upErr) throw new AppError(500, 'STORAGE_ERROR', upErr.message);

    const { data: pub } = supabaseAdmin.storage.from(env.supabaseStorageBucket).getPublicUrl(storagePath);
    publicUrl = pub.publicUrl;

    const { data: imgRow, error: insErr } = await supabaseAdmin
      .from('product_images')
      .insert({
        product_id: productId,
        colour_tag: colourTag,
        storage_path: storagePath,
        url: publicUrl,
        alt_text: altText || 'VYBE product photograph',
        display_order: Number(displayOrder) || 1,
        is_primary: Boolean(isPrimary),
      })
      .select()
      .single();
    if (insErr) throw new AppError(400, 'DB_ERROR', insErr.message);
    return imgRow;
  }

  const uploadDir = path.join(env.rootDir, 'frontend/assets/images/uploads');
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, safeName), file.buffer);
  publicUrl = `/assets/images/uploads/${safeName}`;

  const imgRow = {
    id: crypto.randomUUID(),
    product_id: productId,
    colour_tag: colourTag,
    storage_path: storagePath,
    url: publicUrl,
    alt_text: altText || 'VYBE product photograph',
    display_order: Number(displayOrder) || 1,
    is_primary: Boolean(isPrimary),
  };
  demoStore.state.product_images.push(imgRow);
  demoStore.save();
  return imgRow;
}

export async function adminReorderProductImages(productId, orderedIds) {
  if (!Array.isArray(orderedIds)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'orderedIds array is required.');
  }
  if (env.isSupabaseConfigured && supabaseAdmin) {
    for (let i = 0; i < orderedIds.length; i++) {
      await supabaseAdmin
        .from('product_images')
        .update({ display_order: i + 1, is_primary: i === 0 })
        .eq('id', orderedIds[i])
        .eq('product_id', productId);
    }
    return { updated: true };
  }

  orderedIds.forEach((id, i) => {
    const img = demoStore.state.product_images.find((im) => im.id === id && im.product_id === productId);
    if (img) {
      img.display_order = i + 1;
      img.is_primary = i === 0;
    }
  });
  demoStore.save();
  return { updated: true };
}

export async function adminListOrders() {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false });
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return data || [];
  }
  return demoStore.state.orders.map((o) => ({
    ...o,
    order_items: demoStore.state.order_items.filter((oi) => oi.order_id === o.id),
  }));
}

export async function adminUpdateOrderStatus(orderId, { status, tracking_number, tracking_carrier, adminUserId, note = '' }) {
  const validStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
  if (!validStatuses.includes(status)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid order status.');
  }

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data: prev } = await supabaseAdmin.from('orders').select('status').eq('id', orderId).maybeSingle();
    if (!prev) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');

    const { data, error } = await supabaseAdmin
      .from('orders')
      .update({
        status,
        ...(tracking_number !== undefined ? { tracking_number } : {}),
        ...(tracking_carrier !== undefined ? { tracking_carrier } : {}),
      })
      .eq('id', orderId)
      .select()
      .single();
    if (error) throw new AppError(400, 'ORDER_UPDATE_ERROR', error.message);

    await supabaseAdmin.from('order_status_audit').insert({
      order_id: orderId,
      previous_status: prev.status,
      new_status: status,
      changed_by: adminUserId,
      note,
    });
    return data;
  }

  const order = demoStore.state.orders.find((o) => o.id === orderId);
  if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  const prevStatus = order.status;
  order.status = status;
  if (tracking_number !== undefined) order.tracking_number = tracking_number;
  if (tracking_carrier !== undefined) order.tracking_carrier = tracking_carrier;
  order.updated_at = new Date().toISOString();

  demoStore.state.order_status_audit.unshift({
    id: crypto.randomUUID(),
    order_id: orderId,
    previous_status: prevStatus,
    new_status: status,
    changed_by: adminUserId,
    note,
    created_at: new Date().toISOString(),
  });
  demoStore.save();
  return order;
}

export async function adminListCoupons() {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin.from('coupons').select('*').order('created_at', { ascending: false });
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return data || [];
  }
  return demoStore.state.coupons;
}

export async function adminCreateCoupon(payload) {
  const code = String(payload.code || '').trim().toUpperCase();
  if (!code) throw new AppError(400, 'VALIDATION_ERROR', 'Coupon code is required.');

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('coupons')
      .insert({
        code,
        description: payload.description || '',
        discount_type: payload.discount_type,
        discount_value: Number(payload.discount_value),
        min_order_amount: Number(payload.min_order_amount || 0),
        max_discount_amount: payload.max_discount_amount ? Number(payload.max_discount_amount) : null,
        usage_limit: payload.usage_limit ? Number(payload.usage_limit) : null,
        is_active: payload.is_active !== false,
      })
      .select()
      .single();
    if (error) throw new AppError(400, 'COUPON_ERROR', error.message);
    return data;
  }

  if (demoStore.state.coupons.some((c) => c.code === code)) {
    throw new AppError(409, 'DUPLICATE_COUPON', 'Coupon code already exists.');
  }
  const coupon = {
    id: crypto.randomUUID(),
    code,
    description: payload.description || '',
    discount_type: payload.discount_type,
    discount_value: Number(payload.discount_value),
    min_order_amount: Number(payload.min_order_amount || 0),
    max_discount_amount: payload.max_discount_amount ? Number(payload.max_discount_amount) : null,
    usage_limit: payload.usage_limit ? Number(payload.usage_limit) : null,
    used_count: 0,
    is_active: payload.is_active !== false,
  };
  demoStore.state.coupons.unshift(coupon);
  demoStore.save();
  return coupon;
}

export async function adminListCategoriesAndCollections() {
  const [categories, collections] = await Promise.all([listCategories(), listCollections()]);
  return { categories, collections };
}

export async function adminCreateCategory({ name, description }) {
  const slug = slugify(name);
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('categories')
      .insert({ name, slug, description: description || '', display_order: 99 })
      .select()
      .single();
    if (error) throw new AppError(400, 'CATEGORY_ERROR', error.message);
    return data;
  }
  const cat = { id: crypto.randomUUID(), name, slug, description: description || '', image_url: '', display_order: demoStore.state.categories.length + 1 };
  demoStore.state.categories.push(cat);
  demoStore.save();
  return cat;
}

export async function adminCreateCollection({ name, subtitle, description, banner_image_url }) {
  const slug = slugify(name);
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('collections')
      .insert({ name, slug, subtitle: subtitle || '', description: description || '', banner_image_url: banner_image_url || '/assets/images/editorial/atelier-campaign.webp', is_featured: true })
      .select()
      .single();
    if (error) throw new AppError(400, 'COLLECTION_ERROR', error.message);
    return data;
  }
  const col = {
    id: crypto.randomUUID(),
    name,
    slug,
    subtitle: subtitle || '',
    description: description || '',
    banner_image_url: banner_image_url || '/assets/images/editorial/atelier-campaign.webp',
    is_featured: true,
    display_order: demoStore.state.collections.length + 1,
  };
  demoStore.state.collections.push(col);
  demoStore.save();
  return col;
}

export async function adminListCustomers() {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name, phone, preferred_size, created_at')
      .order('created_at', { ascending: false });
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return data || [];
  }
  return demoStore.state.users
    .filter((u) => u.role === 'customer')
    .map(({ id, email, full_name, phone, preferred_size, created_at }) => ({
      id,
      email,
      full_name,
      phone,
      preferred_size,
      created_at,
    }));
}
