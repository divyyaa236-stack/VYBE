import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(rootDir, '.env') });

const isPlaceholder = (val) =>
  !val ||
  /your-project-ref|your-supabase-/i.test(val);

function isValidSupabaseUrl(value) {
  if (isPlaceholder(value)) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      Boolean(url.hostname) &&
      url.pathname === '/' &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

function normalizeSupabaseUrl(value) {
  if (isPlaceholder(value)) return '';
  try {
    const url = new URL(value);
    if (url.pathname.replace(/\/$/, '') === '/rest/v1' && !url.search && !url.hash) {
      url.pathname = '/';
      return url.toString().replace(/\/$/, '');
    }
    return value;
  } catch {
    return value;
  }
}

function getJwtRole(key) {
  const tokenParts = key.split('.');
  if (tokenParts.length !== 3) return null;
  try {
    const payload = JSON.parse(Buffer.from(tokenParts[1], 'base64url').toString('utf8'));
    return payload.role || null;
  } catch {
    return null;
  }
}

const configuredSupabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseUrl = normalizeSupabaseUrl(configuredSupabaseUrl);
const supabaseUrlNormalized = supabaseUrl !== configuredSupabaseUrl;
const supabaseAnonKey = (
  process.env.SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim();
const supabaseServiceRoleKey = (process.env.SUPABASE_SECRET_KEY || '').trim();
const supabaseValues = [supabaseUrl, supabaseAnonKey, supabaseServiceRoleKey];
const hasSupabaseValues = supabaseValues.some((value) => !isPlaceholder(value));
const hasAllSupabaseValues = supabaseValues.every((value) => !isPlaceholder(value));
const serviceRole = getJwtRole(supabaseServiceRoleKey);
const anonRole = getJwtRole(supabaseAnonKey);

const supabaseConfigurationIssues = [];
if (hasSupabaseValues && !hasAllSupabaseValues) {
  supabaseConfigurationIssues.push('Supabase URL, public key, and server secret key must all be configured.');
}
if (hasAllSupabaseValues && !isValidSupabaseUrl(supabaseUrl)) {
  supabaseConfigurationIssues.push('SUPABASE_URL must be the HTTPS project root without a path, query, or fragment.');
}
if (hasAllSupabaseValues && supabaseServiceRoleKey.startsWith('eyJ') && serviceRole !== 'service_role') {
  supabaseConfigurationIssues.push('The server secret key is not a service-role JWT.');
}
if (hasAllSupabaseValues && supabaseAnonKey.startsWith('eyJ') && anonRole !== 'anon') {
  supabaseConfigurationIssues.push('The public key is not an anon-role JWT.');
}
const supabaseConfigured = hasAllSupabaseValues && supabaseConfigurationIssues.length === 0;

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:3001',
  supabaseUrl,
  supabaseAnonKey,
  supabaseServiceRoleKey,
  supabaseStorageBucket: process.env.SUPABASE_STORAGE_BUCKET || 'vybe-media',
  currency: 'INR',
  freeShippingThreshold: Number(process.env.FREE_SHIPPING_THRESHOLD) || 15000,
  standardShippingFee: Number(process.env.STANDARD_SHIPPING_FEE) || 450,
  demoFallback: process.env.DEMO_FALLBACK !== 'false',
  rootDir,
  get supabaseHasConfiguration() {
    return hasSupabaseValues;
  },
  get supabaseUrlWasNormalized() {
    return supabaseUrlNormalized;
  },
  get supabaseConfigurationIssues() {
    return [...supabaseConfigurationIssues];
  },
  get isSupabaseConfigured() {
    return supabaseConfigured;
  },
  get isDemoFallbackEnabled() {
    return !this.isSupabaseConfigured && !this.supabaseHasConfiguration && this.demoFallback;
  },
};
