import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

/**
 * Server-side privileged Supabase client (service-role key).
 * NEVER expose this client or its key to the browser.
 */
export const supabaseAdmin = env.isSupabaseConfigured
  ? createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : null;

/**
 * Public/Anon client used only for public-key auth operations.
 */
export const supabasePublic = env.isSupabaseConfigured
  ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : null;

/**
 * Request-scoped Supabase client bound to a customer's access token so RLS applies.
 */
export function createUserSupabaseClient(accessToken) {
  if (!env.isSupabaseConfigured || !env.supabaseAnonKey || !accessToken) return null;
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
