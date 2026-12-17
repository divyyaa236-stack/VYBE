// ==========================================================================
// VYBE — Core API Client, Formatting & Session Utilities
// ==========================================================================

const TOKEN_KEY = 'vybe_access_token';
const USER_KEY = 'vybe_user_profile';
const GUEST_KEY = 'vybe_guest_token';

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setSession(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getGuestToken() {
  let token = localStorage.getItem(GUEST_KEY);
  if (!token) {
    if (crypto.randomUUID) {
      token = crypto.randomUUID();
    } else if (crypto.getRandomValues) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      token = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    } else {
      throw new Error('Secure randomness is required to create a guest checkout session.');
    }
    localStorage.setItem(GUEST_KEY, token);
  }
  return token;
}

export function formatINR(amount) {
  const num = Number(amount || 0);
  return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = getAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  headers.set('x-vybe-guest-token', getGuestToken());

  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`/api/v1${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({
    ok: false,
    error: { message: 'Unexpected server response.' },
  }));

  if (!response.ok || !payload.ok) {
    if (response.status === 401 && token) {
      clearSession();
    }
    const err = new Error(payload?.error?.message || `Request failed (${response.status})`);
    err.status = response.status;
    err.code = payload?.error?.code;
    throw err;
  }

  return payload.data;
}

let cachedConfig = null;
export async function getPublicConfig() {
  if (cachedConfig) return cachedConfig;
  cachedConfig = await apiFetch('/config');
  return cachedConfig;
}

export function showToast(message, type = 'default') {
  let container = document.getElementById('vybe-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'vybe-toast-container';
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type === 'error' ? 'toast--error' : ''}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3800);
}
