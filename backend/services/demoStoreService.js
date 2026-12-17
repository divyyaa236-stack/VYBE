import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';
import {
  SEED_CATEGORIES,
  SEED_COLLECTIONS,
  SEED_PRODUCTS,
  SEED_LOOKS,
  SEED_COUPONS,
  SEED_REVIEWS,
} from './seedCatalog.js';

const TOKEN_SECRET = process.env.DEMO_TOKEN_SECRET || 'vybe-local-demo-hmac-secret-do-not-use-in-prod';

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

export function signDemoToken(payload) {
  const data = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(data)).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyDemoToken(token) {
  try {
    const [encoded, sig] = String(token || '').split('.');
    if (!encoded || !sig) return null;
    const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function buildInitialState() {
  const products = [];
  const product_images = [];
  const product_variants = [];
  const inventory = [];

  for (const p of SEED_PRODUCTS) {
    const { images, variants, ...prodCore } = p;
    products.push({
      ...prodCore,
      currency: 'INR',
      delivery_info: 'Complimentary insured courier across India on orders over ₹15,000. 14-day unworn atelier returns.',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    for (const img of images) {
      product_images.push({ ...img, product_id: p.id, variant_id: null, storage_path: '' });
    }
    for (const v of variants) {
      const { stock, ...variantCore } = v;
      product_variants.push({ ...variantCore, product_id: p.id, price_override: null, is_active: true });
      inventory.push({
        id: crypto.randomUUID(),
        variant_id: v.id,
        quantity: stock,
        reserved_quantity: 0,
        low_stock_threshold: 3,
        updated_at: new Date().toISOString(),
      });
    }
  }

  const looks = [];
  const look_items = [];
  for (const l of SEED_LOOKS) {
    const { items, ...lookCore } = l;
    looks.push({ ...lookCore, is_published: true });
    items.forEach((it, idx) => {
      look_items.push({
        id: crypto.randomUUID(),
        look_id: l.id,
        product_id: it.product_id,
        default_variant_id: it.default_variant_id,
        styling_note: it.styling_note,
        display_order: idx + 1,
      });
    });
  }

  // Seeded demo customer & admin accounts for local verification when Supabase is unconfigured
  const demoCustomerId = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001';
  const demoAdminId = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000099';

  return {
    users: [
      {
        id: demoCustomerId,
        email: 'ananya@vybe.luxury',
        password_hash: hashPassword('VybeCustomer!2026'),
        full_name: 'Ananya Sharma',
        phone: '+91 98201 44510',
        preferred_size: 'S',
        role: 'customer',
        created_at: new Date().toISOString(),
      },
      {
        id: demoAdminId,
        email: 'atelier-admin@vybe.luxury',
        password_hash: hashPassword('VybeAdmin!2026'),
        full_name: 'VYBE Atelier Director',
        phone: '+91 22 4001 8800',
        preferred_size: 'S',
        role: 'admin',
        created_at: new Date().toISOString(),
      },
    ],
    categories: structuredClone(SEED_CATEGORIES),
    collections: structuredClone(SEED_COLLECTIONS),
    products,
    product_images,
    product_variants,
    inventory,
    looks,
    look_items,
    carts: [],
    cart_items: [],
    wishlists: [{ id: crypto.randomUUID(), user_id: demoCustomerId }],
    wishlist_items: [],
    addresses: [
      {
        id: '99999999-9999-4999-8999-000000000001',
        user_id: demoCustomerId,
        label: 'Residence',
        full_name: 'Ananya Sharma',
        phone: '+91 98201 44510',
        line1: '14B Altamount Road, Cumballa Hill',
        line2: 'Near Kemp’s Corner',
        city: 'Mumbai',
        state: 'Maharashtra',
        postal_code: '400026',
        country: 'India',
        is_default: true,
        created_at: new Date().toISOString(),
      },
    ],
    coupons: structuredClone(SEED_COUPONS),
    orders: [],
    order_items: [],
    payments: [],
    order_status_audit: [],
    reviews: structuredClone(SEED_REVIEWS),
    newsletter_subscribers: [],
  };
}

const dataFile = path.join(env.rootDir, 'backend/data/runtime-store.json');

function loadState() {
  try {
    if (fs.existsSync(dataFile)) {
      const parsed = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
      if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seeded state if corrupted
  }
  const initial = buildInitialState();
  saveState(initial);
  return initial;
}

function saveState(state) {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(state, null, 2));
}

export const demoStore = {
  state: loadState(),
  save() {
    saveState(this.state);
  },
  reset() {
    this.state = buildInitialState();
    saveState(this.state);
  },
  hashPassword,
  verifyPassword,
};

export function getDemoUserRole(userId) {
  const user = demoStore.state.users.find((u) => u.id === userId);
  return user?.role || 'customer';
}
