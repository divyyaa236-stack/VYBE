import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoStore } from './demoStoreService.js';
import { AppError } from '../middleware/errorHandler.js';

function enrichDemoProduct(product) {
  const s = demoStore.state;
  const category = s.categories.find((c) => c.id === product.category_id) || null;
  const collection = s.collections.find((c) => c.id === product.collection_id) || null;
  const images = s.product_images
    .filter((img) => img.product_id === product.id)
    .sort((a, b) => a.display_order - b.display_order);
  const variants = s.product_variants
    .filter((v) => v.product_id === product.id && v.is_active)
    .map((v) => {
      const inv = s.inventory.find((i) => i.variant_id === v.id);
      return {
        ...v,
        effective_price: v.price_override ?? product.base_price,
        stock: inv ? Math.max(0, inv.quantity - inv.reserved_quantity) : 0,
      };
    });
  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
  const reviews = s.reviews.filter((r) => r.product_id === product.id && r.status === 'approved');

  return {
    ...product,
    base_price: Number(product.base_price),
    compare_at_price: product.compare_at_price ? Number(product.compare_at_price) : null,
    category,
    collection,
    images,
    variants,
    total_stock: totalStock,
    in_stock: totalStock > 0,
    reviews,
  };
}

function hydrateSupabaseProduct(row) {
  const images = (row.product_images || []).sort((a, b) => a.display_order - b.display_order);
  const variants = (row.product_variants || [])
    .filter((v) => v.is_active)
    .map((v) => {
      const inv = Array.isArray(v.inventory) ? v.inventory[0] : v.inventory;
      return {
        id: v.id,
        product_id: v.product_id,
        sku: v.sku,
        size: v.size,
        colour: v.colour,
        colour_hex: v.colour_hex,
        price_override: v.price_override ? Number(v.price_override) : null,
        effective_price: v.price_override ? Number(v.price_override) : Number(row.base_price),
        stock: inv ? Math.max(0, inv.quantity - inv.reserved_quantity) : 0,
      };
    });
  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
  return {
    ...row,
    base_price: Number(row.base_price),
    compare_at_price: row.compare_at_price ? Number(row.compare_at_price) : null,
    category: row.categories || null,
    collection: row.collections || null,
    images,
    variants,
    total_stock: totalStock,
    in_stock: totalStock > 0,
    reviews: (row.reviews || []).filter((r) => r.status === 'approved'),
  };
}

export async function listCategories() {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('categories')
      .select('*')
      .order('display_order', { ascending: true });
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return data;
  }
  return [...demoStore.state.categories].sort((a, b) => a.display_order - b.display_order);
}

export async function listCollections() {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('collections')
      .select('*')
      .order('display_order', { ascending: true });
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return data;
  }
  return [...demoStore.state.collections].sort((a, b) => a.display_order - b.display_order);
}

export async function listProducts(filters = {}) {
  const {
    category,
    collection,
    size,
    colour,
    minPrice,
    maxPrice,
    newArrivals,
    featured,
    q,
    sort = 'newest',
    page = 1,
    limit = 12,
    includeDrafts = false,
  } = filters;

  let items = [];

  if (env.isSupabaseConfigured && supabaseAdmin) {
    let query = supabaseAdmin.from('products').select(`
      *,
      categories(*),
      collections(*),
      product_images(*),
      product_variants(*, inventory(quantity, reserved_quantity))
    `);
    if (!includeDrafts) query = query.eq('status', 'published');
    const { data, error } = await query;
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    items = data.map(hydrateSupabaseProduct);
  } else {
    items = demoStore.state.products
      .filter((p) => includeDrafts || p.status === 'published')
      .map(enrichDemoProduct);
  }

  // Filtering
  if (category && category !== 'all' && category !== 'clothing') {
    items = items.filter((p) => p.category?.slug === category);
  } else if (category === 'clothing') {
    items = items.filter((p) => ['dresses', 'tops', 'bottoms', 'outerwear'].includes(p.category?.slug));
  }

  if (collection) {
    items = items.filter((p) => p.collection?.slug === collection);
  }

  if (newArrivals === 'true' || newArrivals === true) {
    items = items.filter((p) => p.is_new_arrival);
  }

  if (featured === 'true' || featured === true) {
    items = items.filter((p) => p.is_featured);
  }

  if (size) {
    const targetSizes = String(size).split(',').map((s) => s.trim().toLowerCase());
    items = items.filter((p) =>
      p.variants.some((v) => targetSizes.includes(v.size.toLowerCase()) && v.stock > 0)
    );
  }

  if (colour) {
    const targetColours = String(colour).split(',').map((c) => c.trim().toLowerCase());
    items = items.filter((p) =>
      p.variants.some((v) => targetColours.includes(v.colour.toLowerCase()))
    );
  }

  if (minPrice !== undefined && minPrice !== '') {
    const min = Number(minPrice);
    if (Number.isFinite(min)) items = items.filter((p) => p.base_price >= min);
  }

  if (maxPrice !== undefined && maxPrice !== '') {
    const max = Number(maxPrice);
    if (Number.isFinite(max)) items = items.filter((p) => p.base_price <= max);
  }

  if (q && String(q).trim()) {
    const term = String(q).trim().toLowerCase();
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        p.subtitle.toLowerCase().includes(term) ||
        p.description.toLowerCase().includes(term) ||
        (p.category?.name || '').toLowerCase().includes(term) ||
        (p.collection?.name || '').toLowerCase().includes(term)
    );
  }

  // Sorting
  if (sort === 'price_asc') {
    items.sort((a, b) => a.base_price - b.base_price);
  } else if (sort === 'price_desc') {
    items.sort((a, b) => b.base_price - a.base_price);
  } else {
    items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  const total = items.length;
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(limit) || 12));
  const offset = (pageNum - 1) * pageSize;

  return {
    items: items.slice(offset, offset + pageSize),
    pagination: {
      total,
      page: pageNum,
      limit: pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      hasMore: offset + pageSize < total,
    },
  };
}

export async function getProductBySlugOrId(slugOrId) {
  const { items: allProducts } = await listProducts({ limit: 100, page: 1 });
  const idx = allProducts.findIndex((p) => p.slug === slugOrId || p.id === slugOrId);
  if (idx === -1) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'The requested garment could not be found.');
  }

  const product = allProducts[idx];

  // Fetch approved reviews
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data: reviews } = await supabaseAdmin
      .from('reviews')
      .select('id, author_name, rating, title, body, created_at')
      .eq('product_id', product.id)
      .eq('status', 'approved')
      .order('created_at', { ascending: false });
    product.reviews = reviews || [];
  }

  const prevProduct = idx > 0 ? { name: allProducts[idx - 1].name, slug: allProducts[idx - 1].slug } : null;
  const nextProduct =
    idx < allProducts.length - 1 ? { name: allProducts[idx + 1].name, slug: allProducts[idx + 1].slug } : null;

  const related = allProducts
    .filter(
      (p) =>
        p.id !== product.id &&
        (p.category_id === product.category_id || p.collection_id === product.collection_id)
    )
    .slice(0, 4);

  return { product, prevProduct, nextProduct, related };
}

export async function listLooks() {
  const { items: allProducts } = await listProducts({ limit: 100, page: 1 });
  const productMap = new Map(allProducts.map((p) => [p.id, p]));

  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data: looks, error } = await supabaseAdmin
      .from('looks')
      .select('*, look_items(*)')
      .eq('is_published', true)
      .order('display_order', { ascending: true });
    if (error) throw new AppError(500, 'DB_ERROR', error.message);

    return looks.map((look) => ({
      ...look,
      items: (look.look_items || [])
        .sort((a, b) => a.display_order - b.display_order)
        .map((li) => ({
          ...li,
          product: productMap.get(li.product_id) || null,
        }))
        .filter((li) => li.product),
    }));
  }

  return [...demoStore.state.looks]
    .filter((l) => l.is_published)
    .sort((a, b) => a.display_order - b.display_order)
    .map((look) => ({
      ...look,
      items: demoStore.state.look_items
        .filter((li) => li.look_id === look.id)
        .sort((a, b) => a.display_order - b.display_order)
        .map((li) => ({
          ...li,
          product: productMap.get(li.product_id) || null,
        }))
        .filter((li) => li.product),
    }));
}

export async function subscribeNewsletter({ email, source = 'footer_newsletter' }) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { error } = await supabaseAdmin
      .from('newsletter_subscribers')
      .upsert({ email, consent_given: true, consent_source: source }, { onConflict: 'email' });
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return { email, subscribed: true };
  }

  const existing = demoStore.state.newsletter_subscribers.find((s) => s.email === email);
  if (!existing) {
    demoStore.state.newsletter_subscribers.push({
      email,
      consent_given: true,
      consent_source: source,
      subscribed_at: new Date().toISOString(),
    });
    demoStore.save();
  }
  return { email, subscribed: true };
}

export async function createReview({ productId, userId, authorName, rating, title, body }) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('reviews')
      .insert({
        product_id: productId,
        user_id: userId,
        author_name: authorName,
        rating,
        title,
        body,
        status: 'approved',
      })
      .select()
      .single();
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return data;
  }

  const review = {
    id: crypto.randomUUID(),
    product_id: productId,
    user_id: userId,
    author_name: authorName,
    rating,
    title,
    body,
    status: 'approved',
    created_at: new Date().toISOString(),
  };
  demoStore.state.reviews.unshift(review);
  demoStore.save();
  return review;
}
