// ==========================================================================
// VYBE — Customer & Admin Authentication Flows
// ==========================================================================
import { apiFetch, getGuestToken, getPublicConfig, setSession, showToast } from './api.js';
import { getGuestWishlistIds } from './wishlist.js';

export async function initLoginPage() {
  const form = document.getElementById('login-form');
  const errorBox = document.getElementById('login-error');
  const demoHintBox = document.getElementById('demo-auth-hint');
  if (!form) return;

  try {
    const cfg = await getPublicConfig();
    if (cfg.dataMode === 'demo_fallback' && demoHintBox) {
      demoHintBox.hidden = false;
    }
  } catch {
    // Ignore
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (errorBox) errorBox.hidden = true;

    const email = form.email.value.trim();
    const password = form.password.value;

    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          guest_token: getGuestToken(),
          guest_wishlist_ids: getGuestWishlistIds(),
        }),
      });
      setSession(data.access_token, data.user);
      localStorage.removeItem('vybe_guest_wishlist');
      showToast(`Welcome back, ${data.user.full_name || data.user.email}.`);

      const nextUrl = new URLSearchParams(window.location.search).get('next');
      if (nextUrl && nextUrl.startsWith('/')) {
        window.location.href = nextUrl;
      } else if (data.user.role === 'admin') {
        window.location.href = '/admin';
      } else {
        window.location.href = '/account';
      }
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = err.message;
        errorBox.hidden = false;
      }
    }
  });

  // Password recovery inline form
  const recoverBtn = document.getElementById('show-recover-btn');
  const recoverSection = document.getElementById('recover-section');
  const recoverForm = document.getElementById('recover-form');
  const recoverMsg = document.getElementById('recover-message');

  recoverBtn?.addEventListener('click', () => {
    if (recoverSection) recoverSection.hidden = !recoverSection.hidden;
  });

  recoverForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = recoverForm.recover_email.value.trim();
    try {
      const res = await apiFetch('/auth/recover', {
        method: 'POST',
        body: JSON.stringify({
          email,
          redirect_to: `${window.location.origin}/reset-password`,
        }),
      });
      if (recoverMsg) {
        recoverMsg.className = 'alert alert--success';
        recoverMsg.innerHTML = res.demo_reset_token
          ? `Demo recovery link ready: <a href="/reset-password?token=${encodeURIComponent(res.demo_reset_token)}" style="text-decoration:underline;">Reset Password Now</a>`
          : 'If an account exists for that email, recovery instructions have been dispatched.';
        recoverMsg.hidden = false;
      }
    } catch (err) {
      if (recoverMsg) {
        recoverMsg.className = 'alert alert--error';
        recoverMsg.textContent = err.message;
        recoverMsg.hidden = false;
      }
    }
  });
}

export function initRegisterPage() {
  const form = document.getElementById('register-form');
  const errorBox = document.getElementById('register-error');
  const successBox = document.getElementById('register-success');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (errorBox) errorBox.hidden = true;
    if (successBox) successBox.hidden = true;

    const full_name = form.full_name.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;

    try {
      const data = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name,
          email,
          password,
          guest_wishlist_ids: getGuestWishlistIds(),
        }),
      });

      if (data.requires_email_confirmation) {
        if (successBox) {
          successBox.textContent = 'Account created. Please check your inbox to confirm your email address before signing in.';
          successBox.hidden = false;
        }
        return;
      }

      setSession(data.access_token, data.user);
      localStorage.removeItem('vybe_guest_wishlist');
      showToast('Welcome to VYBE.');
      window.location.href = '/account';
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = err.message;
        errorBox.hidden = false;
      }
    }
  });
}

export function initResetPasswordPage() {
  const form = document.getElementById('reset-password-form');
  const msgBox = document.getElementById('reset-message');
  if (!form) return;

  const params = new URLSearchParams(window.location.search);
  const demoToken = params.get('token') || '';
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const supaAccess = hashParams.get('access_token') || '';
  if (supaAccess) setSession(supaAccess, null);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = form.password.value;
    try {
      await apiFetch('/auth/update-password', {
        method: 'POST',
        body: JSON.stringify({ password, reset_token: demoToken }),
      });
      if (msgBox) {
        msgBox.className = 'alert alert--success';
        msgBox.innerHTML = 'Password updated successfully. <a href="/login" style="text-decoration:underline;">Sign in</a>';
        msgBox.hidden = false;
      }
    } catch (err) {
      if (msgBox) {
        msgBox.className = 'alert alert--error';
        msgBox.textContent = err.message;
        msgBox.hidden = false;
      }
    }
  });
}
