import { supabaseAdmin } from '../config/supabase.js';
import { env } from '../config/env.js';
import { getDemoUserRole } from '../services/demoStoreService.js';

export async function requireAdmin(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        ok: false,
        error: { code: 'UNAUTHORIZED', message: 'Admin authentication required.' },
      });
    }

    if (env.isSupabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('user_roles')
        .select('role')
        .eq('user_id', req.user.id)
        .eq('role', 'admin')
        .maybeSingle();

      if (error || !data) {
        return res.status(403).json({
          ok: false,
          error: { code: 'FORBIDDEN', message: 'Administrator privileges required.' },
        });
      }
      req.user.role = 'admin';
      return next();
    }

    if (env.demoFallback) {
      const role = getDemoUserRole(req.user.id);
      if (role !== 'admin') {
        return res.status(403).json({
          ok: false,
          error: { code: 'FORBIDDEN', message: 'Administrator privileges required.' },
        });
      }
      req.user.role = 'admin';
      return next();
    }

    return res.status(403).json({
      ok: false,
      error: { code: 'FORBIDDEN', message: 'Administrator privileges required.' },
    });
  } catch (err) {
    return next(err);
  }
}
