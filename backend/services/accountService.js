import crypto from 'crypto';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoStore } from './demoStoreService.js';
import { AppError } from '../middleware/errorHandler.js';

export async function getProfile(userId) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name, phone, preferred_size, created_at')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw new AppError(500, 'DB_ERROR', error.message);

    const { data: roleRow } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'admin')
      .maybeSingle();

    return {
      ...(data || { id: userId }),
      role: roleRow ? 'admin' : 'customer',
    };
  }

  const user = demoStore.state.users.find((u) => u.id === userId);
  if (!user) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profile not found.');
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    phone: user.phone,
    preferred_size: user.preferred_size,
    role: user.role,
    created_at: user.created_at,
  };
}

export async function updateProfile(userId, { full_name, phone, preferred_size }) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({ full_name, phone, preferred_size })
      .eq('id', userId)
      .select()
      .single();
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return data;
  }

  const user = demoStore.state.users.find((u) => u.id === userId);
  if (!user) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profile not found.');
  if (full_name !== undefined) user.full_name = full_name;
  if (phone !== undefined) user.phone = phone;
  if (preferred_size !== undefined) user.preferred_size = preferred_size;
  demoStore.save();
  return getProfile(userId);
}

export async function listAddresses(userId) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('addresses')
      .select('*')
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return data || [];
  }

  return demoStore.state.addresses.filter((a) => a.user_id === userId);
}

export async function createAddress(userId, payload) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    if (payload.is_default) {
      await supabaseAdmin.from('addresses').update({ is_default: false }).eq('user_id', userId);
    }
    const { data, error } = await supabaseAdmin
      .from('addresses')
      .insert({ ...payload, user_id: userId })
      .select()
      .single();
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return data;
  }

  if (payload.is_default) {
    demoStore.state.addresses
      .filter((a) => a.user_id === userId)
      .forEach((a) => {
        a.is_default = false;
      });
  }
  const addr = {
    id: crypto.randomUUID(),
    user_id: userId,
    ...payload,
    created_at: new Date().toISOString(),
  };
  demoStore.state.addresses.unshift(addr);
  demoStore.save();
  return addr;
}

export async function updateAddress(userId, addressId, payload) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    if (payload.is_default) {
      await supabaseAdmin.from('addresses').update({ is_default: false }).eq('user_id', userId);
    }
    const { data, error } = await supabaseAdmin
      .from('addresses')
      .update(payload)
      .eq('id', addressId)
      .eq('user_id', userId)
      .select()
      .maybeSingle();
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    if (!data) throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
    return data;
  }

  const addr = demoStore.state.addresses.find((a) => a.id === addressId && a.user_id === userId);
  if (!addr) throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
  if (payload.is_default) {
    demoStore.state.addresses
      .filter((a) => a.user_id === userId)
      .forEach((a) => {
        a.is_default = false;
      });
  }
  Object.assign(addr, payload);
  demoStore.save();
  return addr;
}

export async function deleteAddress(userId, addressId) {
  if (env.isSupabaseConfigured && supabaseAdmin) {
    const { error } = await supabaseAdmin
      .from('addresses')
      .delete()
      .eq('id', addressId)
      .eq('user_id', userId);
    if (error) throw new AppError(500, 'DB_ERROR', error.message);
    return { deleted: true };
  }

  const before = demoStore.state.addresses.length;
  demoStore.state.addresses = demoStore.state.addresses.filter(
    (a) => !(a.id === addressId && a.user_id === userId)
  );
  if (demoStore.state.addresses.length === before) {
    throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
  }
  demoStore.save();
  return { deleted: true };
}
