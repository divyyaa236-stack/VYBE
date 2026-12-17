import { supabaseAdmin } from '../config/supabase.js';
import { env } from '../config/env.js';
import { verifyDemoToken } from '../services/demoStoreService.js';

export function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return '';
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    req.accessToken = token || null;
    req.guestToken = (req.headers['x-vybe-guest-token'] || '').toString().trim() || null;
    req.user = null;

    if (!token) return next();

    if (env.isSupabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin.auth.getUser(token);
      if (!error && data?.user) {
        req.user = {
          id: data.user.id,
          email: data.user.email,
          fullName: data.user.user_metadata?.full_name || '',
        };
      }
      return next();
    }

    if (env.demoFallback) {
      const demoUser = verifyDemoToken(token);
      if (demoUser) {
        req.user = {
          id: demoUser.id,
          email: demoUser.email,
          fullName: demoUser.full_name,
          role: demoUser.role,
        };
      }
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireAuth(req, res, next) {
  if (!req.user || !req.user.id) {
    return res.status(401).json({
      ok: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication is required to access this resource.',
      },
    });
  }
  return next();
}
