import crypto from 'crypto';
import { env } from '../config/env.js';
import { supabaseAdmin, supabasePublic, createUserSupabaseClient } from '../config/supabase.js';
import { demoStore, signDemoToken } from './demoStoreService.js';
import { AppError } from '../middleware/errorHandler.js';

export async function registerCustomer({ email, password, fullName }) {
  if (!password || String(password).length < 8) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Password must be at least 8 characters long.');
  }

  if (env.isSupabaseConfigured && supabasePublic) {
    const { data, error } = await supabasePublic.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });
    if (error) throw new AppError(400, 'AUTH_ERROR', error.message);

    return {
      user: data.user
        ? { id: data.user.id, email: data.user.email, full_name: fullName, role: 'customer' }
        : null,
      access_token: data.session?.access_token || null,
      requires_email_confirmation: !data.session,
    };
  }

  if (demoStore.state.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
  }

  const user = {
    id: crypto.randomUUID(),
    email: email.toLowerCase(),
    password_hash: demoStore.hashPassword(password),
    full_name: fullName,
    phone: '',
    preferred_size: '',
    role: 'customer',
    created_at: new Date().toISOString(),
  };

  demoStore.state.users.push(user);
  demoStore.state.wishlists.push({ id: crypto.randomUUID(), user_id: user.id });
  demoStore.save();

  const accessToken = signDemoToken({
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    role: user.role,
  });

  return {
    user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role },
    access_token: accessToken,
    requires_email_confirmation: false,
  };
}

export async function loginCustomer({ email, password }) {
  if (!password) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Password is required.');
  }

  if (env.isSupabaseConfigured && supabasePublic && supabaseAdmin) {
    const { data, error } = await supabasePublic.auth.signInWithPassword({ email, password });
    if (error || !data?.session || !data?.user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const { data: roleRow } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', data.user.id)
      .eq('role', 'admin')
      .maybeSingle();

    return {
      user: {
        id: data.user.id,
        email: data.user.email,
        full_name: data.user.user_metadata?.full_name || '',
        role: roleRow ? 'admin' : 'customer',
      },
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    };
  }

  const user = demoStore.state.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user || !demoStore.verifyPassword(password, user.password_hash)) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const accessToken = signDemoToken({
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    role: user.role,
  });

  return {
    user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role },
    access_token: accessToken,
  };
}

export async function requestPasswordReset({ email, redirectTo }) {
  if (env.isSupabaseConfigured && supabasePublic) {
    const { error } = await supabasePublic.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw new AppError(400, 'AUTH_ERROR', error.message);
    return { sent: true };
  }

  // In local demo mode, generate a short-lived signed reset token
  const user = demoStore.state.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  return {
    sent: true,
    demo_reset_token: user ? signDemoToken({ id: user.id, email: user.email, purpose: 'reset' }) : null,
  };
}

export async function updatePassword({ accessToken, userId, newPassword }) {
  if (!newPassword || String(newPassword).length < 8) {
    throw new AppError(400, 'VALIDATION_ERROR', 'New password must be at least 8 characters long.');
  }

  if (env.isSupabaseConfigured) {
    const client = createUserSupabaseClient(accessToken);
    if (!client) throw new AppError(401, 'UNAUTHORIZED', 'Valid session required.');
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) throw new AppError(400, 'AUTH_ERROR', error.message);
    return { updated: true };
  }

  const user = demoStore.state.users.find((u) => u.id === userId);
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'Account not found.');
  user.password_hash = demoStore.hashPassword(newPassword);
  demoStore.save();
  return { updated: true };
}
