// ==========================================================================
// VYBE — Customer Account, Saved Addresses & My Orders
// ==========================================================================
import { apiFetch, clearSession, escapeHtml, formatINR, getAccessToken, setSession, showToast } from './api.js';

function requireLoginRedirect() {
  if (!getAccessToken()) {
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    return true;
  }
  return false;
}

export async function initAccountPage() {
  const root = document.getElementById('account-root');
  if (!root || requireLoginRedirect()) return;

  try {
    const [profile, addresses] = await Promise.all([
      apiFetch('/account/profile'),
      apiFetch('/account/addresses'),
    ]);

    root.innerHTML = `
      <div class="account-grid">
        <aside class="account-nav" aria-label="Account sections">
          <a href="/account" class="is-active">Profile &amp; Addresses</a>
          <a href="/orders">My Orders</a>
          <a href="/wishlist">Saved Wishlist</a>
          ${profile.role === 'admin' ? '<a href="/admin" class="text-oxblood">Admin Studio</a>' : ''}
          <button type="button" id="account-logout-btn">Sign Out</button>
        </aside>

        <div style="display:grid; gap:var(--space-6);">
          <section style="background:var(--bg-surface); border:1px solid var(--border-subtle); padding:var(--space-6);">
            <span class="eyebrow">Client Profile</span>
            <h2 style="font-size:var(--text-2xl); margin-top:0.25rem; margin-bottom:var(--space-4);">${escapeHtml(profile.full_name || profile.email)}</h2>
            <form id="profile-update-form" style="max-width:520px;">
              <div class="form-group">
                <label class="form-label" for="prof-email">Email</label>
                <input id="prof-email" class="form-input" type="email" value="${escapeHtml(profile.email)}" disabled>
              </div>
              <div class="form-group">
                <label class="form-label" for="prof-name">Full Name</label>
                <input id="prof-name" name="full_name" class="form-input" type="text" value="${escapeHtml(profile.full_name || '')}" required>
              </div>
              <div class="form-group">
                <label class="form-label" for="prof-phone">Phone</label>
                <input id="prof-phone" name="phone" class="form-input" type="tel" value="${escapeHtml(profile.phone || '')}">
              </div>
              <div class="form-group">
                <label class="form-label" for="prof-size">Preferred Size</label>
                <select id="prof-size" name="preferred_size" class="form-select">
                  ${['', 'XS', 'S', 'M', 'L']
                    .map((sz) => `<option value="${sz}" ${profile.preferred_size === sz ? 'selected' : ''}>${sz || 'Select'}</option>`)
                    .join('')}
                </select>
              </div>
              <button type="submit" class="btn btn--primary">Save Profile</button>
            </form>
          </section>

          <section id="addresses" style="background:var(--bg-surface); border:1px solid var(--border-subtle); padding:var(--space-6);">
            <span class="eyebrow">Delivery Book</span>
            <h2 style="font-size:var(--text-2xl); margin-top:0.25rem; margin-bottom:var(--space-4);">Saved Addresses (${addresses.length})</h2>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:var(--space-4); margin-bottom:var(--space-6);">
              ${
                addresses.length
                  ? addresses
                      .map(
                        (a) => `
                        <article style="border:1px solid var(--border-subtle); padding:var(--space-4);">
                          <div style="display:flex; justify-content:space-between; align-items:center;">
                            <strong>${escapeHtml(a.label)}</strong>
                            ${a.is_default ? '<span class="eyebrow eyebrow--gold">Default</span>' : ''}
                          </div>
                          <p class="mt-2" style="font-size:0.9rem;">${escapeHtml(a.full_name)}<br>${escapeHtml(a.line1)}<br>${escapeHtml(a.city)}, ${escapeHtml(a.state)} ${escapeHtml(a.postal_code)}<br>${escapeHtml(a.phone)}</p>
                          <button type="button" class="btn btn--ghost mt-3" data-delete-addr="${escapeHtml(a.id)}" style="font-size:0.72rem; color:var(--color-oxblood);">Delete</button>
                        </article>
                      `
                      )
                      .join('')
                  : '<p class="text-muted">No saved addresses yet.</p>'
              }
            </div>

            <h3 style="font-size:var(--text-lg); margin-bottom:var(--space-3);">Add New Address</h3>
            <form id="add-address-form" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:var(--space-3);">
              <input name="label" class="form-input" placeholder="Label (e.g. Home, Studio)" value="Home" required>
              <input name="full_name" class="form-input" placeholder="Recipient Full Name" required>
              <input name="phone" class="form-input" placeholder="Phone Number" required>
              <input name="line1" class="form-input" placeholder="Street / Building" required>
              <input name="line2" class="form-input" placeholder="Apartment / Landmark (optional)">
              <input name="city" class="form-input" placeholder="City" required>
              <input name="state" class="form-input" placeholder="State" required>
              <input name="postal_code" class="form-input" placeholder="PIN / Postal Code" required>
              <label style="display:flex; align-items:center; gap:0.5rem; font-size:0.85rem;">
                <input type="checkbox" name="is_default"> Set as default address
              </label>
              <button type="submit" class="btn btn--secondary">Save Address</button>
            </form>
          </section>
        </div>
      </div>
    `;

    document.getElementById('account-logout-btn')?.addEventListener('click', () => {
      clearSession();
      window.location.href = '/';
    });

    document.getElementById('profile-update-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      try {
        const updated = await apiFetch('/account/profile', {
          method: 'PATCH',
          body: JSON.stringify({
            full_name: form.full_name.value.trim(),
            phone: form.phone.value.trim(),
            preferred_size: form.preferred_size.value,
          }),
        });
        setSession(getAccessToken(), updated);
        showToast('Profile updated.');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('add-address-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      try {
        await apiFetch('/account/addresses', {
          method: 'POST',
          body: JSON.stringify({
            label: f.label.value.trim(),
            full_name: f.full_name.value.trim(),
            phone: f.phone.value.trim(),
            line1: f.line1.value.trim(),
            line2: f.line2.value.trim(),
            city: f.city.value.trim(),
            state: f.state.value.trim(),
            postal_code: f.postal_code.value.trim(),
            is_default: f.is_default.checked,
          }),
        });
        showToast('Delivery address saved.');
        await initAccountPage();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    root.querySelectorAll('[data-delete-addr]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await apiFetch(`/account/addresses/${btn.getAttribute('data-delete-addr')}`, { method: 'DELETE' });
          showToast('Address removed.');
          await initAccountPage();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  } catch (err) {
    if (err.status === 401) {
      clearSession();
      window.location.href = '/login';
      return;
    }
    root.innerHTML = `<div class="alert alert--error">${escapeHtml(err.message)}</div>`;
  }
}

export async function initOrdersPage() {
  const root = document.getElementById('orders-root');
  if (!root || requireLoginRedirect()) return;

  try {
    const orders = await apiFetch('/orders');
    if (!orders.length) {
      root.innerHTML = `
        <div class="empty-state">
          <h2>No Orders Yet</h2>
          <p class="text-muted">Once you place an order, your receipts, status updates, and tracking will appear here.</p>
          <a href="/shop" class="btn btn--primary mt-4">Explore Collection</a>
        </div>
      `;
      return;
    }

    root.innerHTML = `
      <div style="display:grid; gap:var(--space-5);">
        ${orders
          .map(
            (o) => `
            <article style="background:var(--bg-surface); border:1px solid var(--border-subtle); padding:var(--space-5);">
              <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:1rem; padding-bottom:var(--space-4); border-bottom:1px solid var(--border-subtle);">
                <div>
                  <span class="eyebrow">Order Reference</span>
                  <h2 style="font-size:var(--text-xl);">${escapeHtml(o.order_reference)}</h2>
                  <p class="text-muted" style="font-size:0.82rem;">Placed on ${new Date(o.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</p>
                </div>
                <div style="text-align:right;">
                  <span class="eyebrow eyebrow--oxblood">${escapeHtml(o.status)} · Payment: ${escapeHtml(o.payment_status)}</span>
                  <div style="font-size:var(--text-lg); font-weight:600; margin-top:0.25rem;">${formatINR(o.total_amount)}</div>
                  ${o.tracking_number ? `<p class="text-muted" style="font-size:0.78rem;">Tracking (${escapeHtml(o.tracking_carrier || 'Courier')}): ${escapeHtml(o.tracking_number)}</p>` : ''}
                </div>
              </div>
              <div class="mt-4" style="display:grid; gap:0.65rem;">
                ${(o.order_items || [])
                  .map(
                    (oi) => `
                    <div style="display:flex; justify-content:space-between; font-size:0.9rem;">
                      <span>${escapeHtml(oi.product_name_snapshot)} (${escapeHtml(oi.colour_snapshot)} / ${escapeHtml(oi.size_snapshot)}) × ${oi.quantity}</span>
                      <span>${formatINR(oi.line_total)}</span>
                    </div>
                  `
                  )
                  .join('')}
              </div>
            </article>
          `
          )
          .join('')}
      </div>
    `;
  } catch (err) {
    root.innerHTML = `<div class="alert alert--error">${escapeHtml(err.message)}</div>`;
  }
}
