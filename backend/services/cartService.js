import crypto from 'crypto';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoStore } from './demoStoreService.js';
import { AppError } from '../middleware/errorHandler.js';

function calculateSummary(items) {
  const subtotal = items.reduce((sum, item) => sum + item.line_total, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const shippingFee = subtotal > 0 && subtotal < env.freeShippingThreshold ? env.standardShippingFee : 0;
  return {
    items,
    item_count: itemCount,
    subtotal,
    shipping_fee: shippingFee,
    free_shipping_threshold: env.freeShippingThreshold,
    estimated_total: subtotal + shippingFee,
    currency: env.currency,
  };
}

async function resolveOrCreateCart({ userId, guestToken }) {
  if (!userId && !guestToken) {
    throw new AppError(400, 'CART_SESSION_REQUIRED', 'A customer session or guest cart token is required.');
  }

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const query = userId
      ? supabaseAdmin.from('carts').select('*').eq('user_id', userId).maybeSingle()
      : supabaseAdmin.from('carts').select('*').eq('guest_token', guestToken).maybeSingle();
    const { data: existing, error } = await query;
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    if (existing) return existing;

    const payload = userId ? { user_id: userId } : { guest_token: guestToken };
    const { data: created, error: insertErr } = await supabaseAdmin
      .from('carts')
      .insert(payload)
      .select()
      .single();
    if (insertErr) throw new AppError(500, 'DB_ERROR', insertErr.message);
    return created;
  }

  let cart = userId
    ? demoStore.state.carts.find((c) => c.user_id === userId)
    : demoStore.state.carts.find((c) => c.guest_token === guestToken);

  if (!cart) {
    cart = {
      id: crypto.randomUUID(),
      user_id: userId || null,
      guest_token: userId ? null : guestToken,
      currency: 'INR',
      created_at: new Date().toISOString(),
    };
    demoStore.state.carts.push(cart);
    demoStore.save();
  }
  return cart;
}

async function getVariantWithStock(variantId) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('product_variants')
      .select(`
        *,
        products!inner(id, name, slug, base_price, status, product_images(url, is_primary, display_order)),
        inventory(quantity, reserved_quantity)
      `)
      .eq('id', variantId)
      .maybeSingle();

    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    if (!data || !data.is_active || data.products.status !== 'published') {
      throw new AppError(404, 'VARIANT_UNAVAILABLE', 'Selected product variant is not available.');
    }
    const inv = Array.isArray(data.inventory) ? data.inventory[0] : data.inventory;
    const primaryImg = (data.products.product_images || []).sort(
      (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.display_order - b.display_order
    )[0]?.url;

    return {
      variant_id: data.id,
      product_id: data.products.id,
      product_name: data.products.name,
      product_slug: data.products.slug,
      sku: data.sku,
      size: data.size,
      colour: data.colour,
      colour_hex: data.colour_hex,
      unit_price: Number(data.price_override ?? data.products.base_price),
      stock: inv ? Math.max(0, inv.quantity - inv.reserved_quantity) : 0,
      image_url: primaryImg || '',
    };
  }

  const variant = demoStore.state.product_variants.find((v) => v.id === variantId && v.is_active);
  if (!variant) {
    throw new AppError(404, 'VARIANT_UNAVAILABLE', 'Selected product variant is not available.');
  }
  const product = demoStore.state.products.find((p) => p.id === variant.product_id && p.status === 'published');
  if (!product) {
    throw new AppError(404, 'VARIANT_UNAVAILABLE', 'Selected product is currently unavailable.');
  }
  const inv = demoStore.state.inventory.find((i) => i.variant_id === variant.id);
  const img = demoStore.state.product_images
    .filter((im) => im.product_id === product.id)
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.display_order - b.display_order)[0];

  return {
    variant_id: variant.id,
    product_id: product.id,
    product_name: product.name,
    product_slug: product.slug,
    sku: variant.sku,
    size: variant.size,
    colour: variant.colour,
    colour_hex: variant.colour_hex,
    unit_price: Number(variant.price_override ?? product.base_price),
    stock: inv ? Math.max(0, inv.quantity - inv.reserved_quantity) : 0,
    image_url: img?.url || '',
  };
}

export async function getCart({ userId, guestToken }) {
  if (!userId && !guestToken) {
    return calculateSummary([]);
  }

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const cartQuery = userId
      ? supabaseAdmin.from('carts').select('id').eq('user_id', userId).maybeSingle()
      : supabaseAdmin.from('carts').select('id').eq('guest_token', guestToken).maybeSingle();
    const { data: cart } = await cartQuery;
    if (!cart) return calculateSummary([]);

    const { data: rows, error } = await supabaseAdmin
      .from('cart_items')
      .select(`
        id, quantity, variant_id,
        product_variants(
          id, sku, size, colour, colour_hex, price_override,
          products(id, name, slug, base_price, status, product_images(url, is_primary, display_order)),
          inventory(quantity, reserved_quantity)
        )
      `)
      .eq('cart_id', cart.id)
      .order('created_at', { ascending: true });
    if (error) throw new AppError(500, 'DB_ERROR', error.message);

    const items = (rows || [])
      .filter((r) => r.product_variants?.products?.status === 'published')
      .map((r) => {
        const pv = r.product_variants;
        const p = pv.products;
        const inv = Array.isArray(pv.inventory) ? pv.inventory[0] : pv.inventory;
        const unitPrice = Number(pv.price_override ?? p.base_price);
        const img = (p.product_images || []).sort(
          (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.display_order - b.display_order
        )[0]?.url;
        return {
          id: r.id,
          variant_id: pv.id,
          product_id: p.id,
          product_name: p.name,
          product_slug: p.slug,
          sku: pv.sku,
          size: pv.size,
          colour: pv.colour,
          colour_hex: pv.colour_hex,
          image_url: img || '',
          quantity: r.quantity,
          available_stock: inv ? Math.max(0, inv.quantity - inv.reserved_quantity) : 0,
          unit_price: unitPrice,
          line_total: unitPrice * r.quantity,
        };
      });

    return calculateSummary(items);
  }

  const cart = userId
    ? demoStore.state.carts.find((c) => c.user_id === userId)
    : demoStore.state.carts.find((c) => c.guest_token === guestToken);
  if (!cart) return calculateSummary([]);

  const rawItems = demoStore.state.cart_items.filter((ci) => ci.cart_id === cart.id);
  const items = [];
  for (const ci of rawItems) {
    try {
      const info = await getVariantWithStock(ci.variant_id);
      items.push({
        id: ci.id,
        ...info,
        available_stock: info.stock,
        quantity: ci.quantity,
        line_total: info.unit_price * ci.quantity,
      });
    } catch {
      // Skip unavailable variants
    }
  }
  return calculateSummary(items);
}

export async function addCartItem({ userId, guestToken, variantId, quantity }) {
  const variant = await getVariantWithStock(variantId);
  if (variant.stock <= 0) {
    throw new AppError(409, 'OUT_OF_STOCK', `${variant.product_name} (${variant.size}) is currently out of stock.`);
  }

  const cart = await resolveOrCreateCart({ userId, guestToken });

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data: existing } = await supabaseAdmin
      .from('cart_items')
      .select('id, quantity')
      .eq('cart_id', cart.id)
      .eq('variant_id', variantId)
      .maybeSingle();

    const nextQty = (existing?.quantity || 0) + quantity;
    if (nextQty > variant.stock) {
      throw new AppError(409, 'INSUFFICIENT_STOCK', `Only ${variant.stock} unit(s) available for ${variant.product_name} (${variant.size}).`);
    }

    if (existing) {
      const { error } = await supabaseAdmin
        .from('cart_items')
        .update({ quantity: nextQty })
        .eq('id', existing.id);
      if (error) throw new AppError(500, 'DB_ERROR', error.message);
    } else {
      const { error } = await supabaseAdmin
        .from('cart_items')
        .insert({ cart_id: cart.id, variant_id: variantId, quantity: nextQty });
      if (error) throw new AppError(500, 'DB_ERROR', error.message);
    }
    return getCart({ userId, guestToken });
  }

  const existing = demoStore.state.cart_items.find(
    (ci) => ci.cart_id === cart.id && ci.variant_id === variantId
  );
  const nextQty = (existing?.quantity || 0) + quantity;
  if (nextQty > variant.stock) {
    throw new AppError(409, 'INSUFFICIENT_STOCK', `Only ${variant.stock} unit(s) available for ${variant.product_name} (${variant.size}).`);
  }

  if (existing) {
    existing.quantity = nextQty;
  } else {
    demoStore.state.cart_items.push({
      id: crypto.randomUUID(),
      cart_id: cart.id,
      variant_id: variantId,
      quantity: nextQty,
    });
  }
  demoStore.save();
  return getCart({ userId, guestToken });
}

export async function addCompleteLookToCart({ userId, guestToken, items }) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Select at least one garment from the look.');
  }

  // Validate ALL items & stock first before mutating cart (atomic pre-check)
  const resolved = [];
  for (const entry of items) {
    const variant = await getVariantWithStock(entry.variantId);
    const qty = Number(entry.quantity || 1);
    if (variant.stock < qty) {
      throw new AppError(
        409,
        'INSUFFICIENT_STOCK',
        `${variant.product_name} (${variant.size} / ${variant.colour}) does not have enough stock (${variant.stock} left).`
      );
    }
    resolved.push({ variant, qty });
  }

  for (const { variant, qty } of resolved) {
    await addCartItem({ userId, guestToken, variantId: variant.variant_id, quantity: qty });
  }

  return getCart({ userId, guestToken });
}

export async function updateCartItem({ userId, guestToken, itemId, quantity }) {
  const currentCart = await getCart({ userId, guestToken });
  const target = currentCart.items.find((i) => i.id === itemId);
  if (!target) {
    throw new AppError(404, 'CART_ITEM_NOT_FOUND', 'Cart item not found.');
  }

  if (quantity > target.available_stock) {
    throw new AppError(
      409,
      'INSUFFICIENT_STOCK',
      `Only ${target.available_stock} unit(s) available for ${target.product_name} (${target.size}).`
    );
  }

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { error } = await supabaseAdmin
      .from('cart_items')
      .update({ quantity })
      .eq('id', itemId);
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return getCart({ userId, guestToken });
  }

  const row = demoStore.state.cart_items.find((ci) => ci.id === itemId);
  if (row) {
    row.quantity = quantity;
    demoStore.save();
  }
  return getCart({ userId, guestToken });
}

export async function removeCartItem({ userId, guestToken, itemId }) {
  const currentCart = await getCart({ userId, guestToken });
  const target = currentCart.items.find((i) => i.id === itemId);
  if (!target) {
    throw new AppError(404, 'CART_ITEM_NOT_FOUND', 'Cart item not found.');
  }

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { error } = await supabaseAdmin.from('cart_items').delete().eq('id', itemId);
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return getCart({ userId, guestToken });
  }

  demoStore.state.cart_items = demoStore.state.cart_items.filter((ci) => ci.id !== itemId);
  demoStore.save();
  return getCart({ userId, guestToken });
}

export async function clearCart({ userId, guestToken }) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const query = userId
      ? supabaseAdmin.from('carts').select('id').eq('user_id', userId).maybeSingle()
      : supabaseAdmin.from('carts').select('id').eq('guest_token', guestToken).maybeSingle();
    const { data: cart } = await query;
    if (cart) {
      await supabaseAdmin.from('cart_items').delete().eq('cart_id', cart.id);
    }
    return;
  }

  const cart = userId
    ? demoStore.state.carts.find((c) => c.user_id === userId)
    : demoStore.state.carts.find((c) => c.guest_token === guestToken);
  if (cart) {
    demoStore.state.cart_items = demoStore.state.cart_items.filter((ci) => ci.cart_id !== cart.id);
    demoStore.save();
  }
}

export async function mergeGuestCart({ userId, guestToken }) {
  if (!userId || !guestToken) return getCart({ userId, guestToken: null });
  const guestCart = await getCart({ userId: null, guestToken });
  for (const item of guestCart.items) {
    try {
      await addCartItem({ userId, guestToken: null, variantId: item.variant_id, quantity: item.quantity });
    } catch {
      // Ignore items exceeding stock on merge
    }
  }
  await clearCart({ userId: null, guestToken });
  return getCart({ userId, guestToken: null });
}
