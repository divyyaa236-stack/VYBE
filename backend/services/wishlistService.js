import crypto from 'crypto';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoStore } from './demoStoreService.js';
import { listProducts } from './catalogService.js';
import { AppError } from '../middleware/errorHandler.js';

export async function getWishlist(userId) {
  const { items: allProducts } = await listProducts({ limit: 100 });
  const productMap = new Map(allProducts.map((p) => [p.id, p]));

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data: wishlist } = await supabaseAdmin
      .from('wishlists')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();
    if (!wishlist) return [];

    const { data: rows, error } = await supabaseAdmin
      .from('wishlist_items')
      .select('id, product_id, variant_id, created_at')
      .eq('wishlist_id', wishlist.id)
      .order('created_at', { ascending: false });
    if (error) throw new AppError(500, 'DB_ERROR', error.message);

    return (rows || [])
      .map((r) => ({ ...r, product: productMap.get(r.product_id) || null }))
      .filter((r) => r.product);
  }

  let wl = demoStore.state.wishlists.find((w) => w.user_id === userId);
  if (!wl) {
    wl = { id: crypto.randomUUID(), user_id: userId };
    demoStore.state.wishlists.push(wl);
    demoStore.save();
  }

  return demoStore.state.wishlist_items
    .filter((wi) => wi.wishlist_id === wl.id)
    .map((wi) => ({ ...wi, product: productMap.get(wi.product_id) || null }))
    .filter((wi) => wi.product);
}

export async function addWishlistItem({ userId, productId, variantId = null }) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    let { data: wl } = await supabaseAdmin
      .from('wishlists')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();
    if (!wl) {
      const { data: created } = await supabaseAdmin
        .from('wishlists')
        .insert({ user_id: userId })
        .select()
        .single();
      wl = created;
    }

    const { error } = await supabaseAdmin
      .from('wishlist_items')
      .upsert(
        { wishlist_id: wl.id, product_id: productId, variant_id: variantId },
        { onConflict: 'wishlist_id,product_id' }
      );
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return getWishlist(userId);
  }

  let wl = demoStore.state.wishlists.find((w) => w.user_id === userId);
  if (!wl) {
    wl = { id: crypto.randomUUID(), user_id: userId };
    demoStore.state.wishlists.push(wl);
  }
  const exists = demoStore.state.wishlist_items.find(
    (wi) => wi.wishlist_id === wl.id && wi.product_id === productId
  );
  if (!exists) {
    demoStore.state.wishlist_items.push({
      id: crypto.randomUUID(),
      wishlist_id: wl.id,
      product_id: productId,
      variant_id: variantId,
      created_at: new Date().toISOString(),
    });
    demoStore.save();
  }
  return getWishlist(userId);
}

export async function removeWishlistItem({ userId, productId }) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data: wl } = await supabaseAdmin
      .from('wishlists')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();
    if (wl) {
      await supabaseAdmin
        .from('wishlist_items')
        .delete()
        .eq('wishlist_id', wl.id)
        .eq('product_id', productId);
    }
    return getWishlist(userId);
  }

  const wl = demoStore.state.wishlists.find((w) => w.user_id === userId);
  if (wl) {
    demoStore.state.wishlist_items = demoStore.state.wishlist_items.filter(
      (wi) => !(wi.wishlist_id === wl.id && wi.product_id === productId)
    );
    demoStore.save();
  }
  return getWishlist(userId);
}

export async function mergeGuestWishlist({ userId, productIds }) {
  if (!Array.isArray(productIds)) return getWishlist(userId);
  for (const pid of productIds) {
    try {
      await addWishlistItem({ userId, productId: pid });
    } catch {
      // Skip invalid IDs
    }
  }
  return getWishlist(userId);
}
