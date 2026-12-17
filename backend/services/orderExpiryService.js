import { supabaseAdmin } from '../config/supabase.js';
import { env } from '../config/env.js';
import { demoStore } from './demoStoreService.js';
import { expireDemoReservations, withCheckoutLock } from './checkoutDomain.js';
import { AppError } from '../middleware/errorHandler.js';

export async function expireUnpaidOrders() {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin.rpc('expire_unpaid_orders');
    if (error) throw new AppError(500, 'ORDER_EXPIRY_FAILED', error.message);
    return Number(data) || 0;
  }
  return withCheckoutLock(async () => expireDemoReservations(demoStore));
}
