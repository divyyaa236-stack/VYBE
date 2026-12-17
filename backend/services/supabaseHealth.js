import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';

export const REQUIRED_TABLES = [
  'profiles',
  'user_roles',
  'categories',
  'collections',
  'products',
  'product_variants',
  'product_images',
  'inventory',
  'looks',
  'look_items',
  'carts',
  'cart_items',
  'wishlists',
  'wishlist_items',
  'addresses',
  'coupons',
  'orders',
  'order_items',
  'payments',
  'reviews',
  'newsletter_subscribers',
  'order_status_audit',
];

function classifyDatabaseError(error) {
  if (error?.code === 'PGRST205' || error?.code === '42P01') return 'missing_or_unexposed';
  if (error?.code === '42501' || error?.status === 401 || error?.status === 403) return 'permission_denied';
  if (error?.code === 'PGRST204' || error?.code === '42703') return 'missing_column';
  return 'request_failed';
}

function safeErrorSummary(error) {
  const summary = { issue: classifyDatabaseError(error) };
  if (/^[A-Z0-9_-]{1,32}$/.test(String(error?.code || ''))) {
    summary.code = error.code;
  }
  if (Number.isInteger(error?.status)) summary.status = error.status;
  return summary;
}

async function checkTable(table) {
  try {
    const { error } = await supabaseAdmin.from(table).select('*').limit(0);
    return { table, exists: !error, ...(error ? safeErrorSummary(error) : {}) };
  } catch {
    return { table, exists: false, issue: 'transport_error' };
  }
}

async function checkColumns(table, columns) {
  try {
    const { error } = await supabaseAdmin.from(table).select(columns.join(',')).limit(0);
    return { table, columns, exists: !error, ...(error ? safeErrorSummary(error) : {}) };
  } catch {
    return { table, columns, exists: false, issue: 'transport_error' };
  }
}

export async function inspectSupabaseDatabase({ includeSchema = true } = {}) {
  if (!env.isSupabaseConfigured || !supabaseAdmin) {
    return {
      connected: false,
      issue: env.supabaseConfigurationIssues.length ? 'invalid_configuration' : 'credentials_missing',
      configurationIssues: env.supabaseConfigurationIssues,
    };
  }

  const tables = await Promise.all(REQUIRED_TABLES.map(checkTable));
  const connected = tables.every((table) => table.exists);
  if (!includeSchema) {
    const categories = tables.find((table) => table.table === 'categories');
    return {
      connected,
      issue: connected ? null : categories?.issue || 'request_failed',
      code: connected ? null : categories?.code || null,
      status: connected ? null : categories?.status || null,
      configurationIssues: [],
      tables,
    };
  }

  const columns = await Promise.all([
    checkColumns('inventory', ['quantity', 'reserved_quantity']),
    checkColumns('orders', ['guest_token_hash', 'reservation_expires_at']),
    checkColumns('payments', ['provider_order_id']),
  ]);
  return {
    connected,
    issue: connected ? null : tables.find((table) => table.table === 'categories')?.issue || 'request_failed',
    code: connected ? null : tables.find((table) => table.table === 'categories')?.code || null,
    status: connected ? null : tables.find((table) => table.table === 'categories')?.status || null,
    tables,
    columns,
  };
}
