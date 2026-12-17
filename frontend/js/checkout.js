// ==========================================================================
// VYBE — Checkout & Order Confirmation Flows
// ==========================================================================
import { apiFetch, escapeHtml, formatINR, getAccessToken, getPublicConfig, showToast } from './api.js';
import { refreshCart } from './cart.js';

export async function initCheckoutPage() {
  const form = document.getElementById('checkout-form');
  const summaryEl = document.getElementById('checkout-summary');
  const savedAddrWrap = document.getElementById('saved-addresses-picker');
  const paymentNoteEl = document.getElementById('payment-config-note');
  if (!form || !summaryEl) return;

  // Require a signed-in session before rendering checkout
  if (!getAccessToken()) {
    const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login?next=${nextUrl}`;
    return;
  }

  let activeCoupon = '';
  let checkoutData = null;

  try {
    const cfg = await getPublicConfig();
    if (paymentNoteEl) {
      paymentNoteEl.innerHTML = `
        <strong>Payment Status:</strong> ${escapeHtml(cfg.payment.message)}
        <br><span class="text-muted">VYBE never stores raw card numbers or CVV credentials.</span>
      `;
    }
  } catch {
    // Ignore
  }

  // Load saved customer profile & addresses when authenticated
  if (getAccessToken()) {
    try {
      const [profile, addresses] = await Promise.all([
        apiFetch('/account/profile'),
        apiFetch('/account/addresses'),
      ]);
      if (profile.email) form.customer_email.value = profile.email;
      if (profile.full_name) form.customer_name.value = profile.full_name;
      if (profile.phone) form.customer_phone.value = profile.phone;

      if (addresses.length && savedAddrWrap) {
        savedAddrWrap.hidden = false;
        savedAddrWrap.innerHTML = `
          <label class="form-label">Select Saved Delivery Address</label>
          <div style="display:grid; gap:0.5rem;">
            ${addresses
              .map(
                (a) => `
                <button type="button" class="btn btn--secondary btn--sm" style="justify-content:flex-start; text-align:left;" data-use-address='${escapeHtml(JSON.stringify(a))}'>
                  <strong>${escapeHtml(a.label)}:</strong>&nbsp;${escapeHtml(a.line1)}, ${escapeHtml(a.city)} ${escapeHtml(a.postal_code)}
                </button>
              `
              )
              .join('')}
          </div>
        `;
        savedAddrWrap.querySelectorAll('[data-use-address]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const addr = JSON.parse(btn.getAttribute('data-use-address'));
            form.customer_name.value = addr.full_name;
            form.customer_phone.value = addr.phone;
            form.line1.value = addr.line1;
            form.line2.value = addr.line2 || '';
            form.city.value = addr.city;
            form.state.value = addr.state;
            form.postal_code.value = addr.postal_code;
            form.country.value = addr.country || 'India';
            showToast(`Loaded "${addr.label}" address.`);
          });
        });
      }
    } catch {
      // Ignore if session expired
    }
  }

  async function refreshPreview() {
    checkoutData = await apiFetch('/orders/checkout/preview', {
      method: 'POST',
      body: JSON.stringify({ coupon_code: activeCoupon }),
    });

    if (!checkoutData.items.length) {
      summaryEl.innerHTML = `
        <div class="empty-state">
          <h3>Your Bag is Empty</h3>
          <p class="text-muted">Add pieces before proceeding to checkout.</p>
          <a href="/shop" class="btn btn--primary mt-4">Shop Collection</a>
        </div>
      `;
      document.getElementById('place-order-btn')?.setAttribute('disabled', 'true');
      return;
    }

    document.getElementById('place-order-btn')?.removeAttribute('disabled');
    summaryEl.innerHTML = `
      <h2 style="font-size:var(--text-xl); margin-bottom:var(--space-4);">Order Summary</h2>
      <div style="display:grid; gap:0.75rem; padding-bottom:var(--space-4); border-bottom:1px solid var(--border-subtle);">
        ${checkoutData.items
          .map(
            (item) => `
            <div style="display:flex; justify-content:space-between; gap:0.75rem; font-size:0.88rem;">
              <div>
                <strong>${escapeHtml(item.product_name)}</strong>
                <div class="text-muted">${escapeHtml(item.colour)} · ${escapeHtml(item.size)} × ${item.quantity}</div>
              </div>
              <span>${formatINR(item.line_total)}</span>
            </div>
          `
          )
          .join('')}
      </div>

      <div style="display:flex; gap:0.5rem; margin-block:var(--space-4);">
        <input type="text" id="coupon-code-input" class="form-input" placeholder="Privilege code (e.g. MOMENT15)" value="${escapeHtml(activeCoupon)}" aria-label="Privilege code">
        <button type="button" id="apply-coupon-btn" class="btn btn--secondary btn--sm">Apply</button>
      </div>
      ${checkoutData.coupon_error ? `<p class="form-error mb-3">${escapeHtml(checkoutData.coupon_error)}</p>` : ''}
      ${checkoutData.applied_coupon ? `<p class="mb-3" style="font-size:0.82rem; color:var(--color-success);">Applied ${escapeHtml(checkoutData.applied_coupon.code)}: ${escapeHtml(checkoutData.applied_coupon.description)}</p>` : ''}

      <div class="summary-row"><span>Subtotal</span><span>${formatINR(checkoutData.subtotal)}</span></div>
      ${checkoutData.discount_amount > 0 ? `<div class="summary-row text-oxblood"><span>Privilege Discount</span><span>−${formatINR(checkoutData.discount_amount)}</span></div>` : ''}
      <div class="summary-row"><span>Insured Courier</span><span>${checkoutData.shipping_fee === 0 ? 'Complimentary' : formatINR(checkoutData.shipping_fee)}</span></div>
      <div class="summary-row summary-row--total"><span>Total (INR)</span><span>${formatINR(checkoutData.total_amount)}</span></div>
    `;

    document.getElementById('apply-coupon-btn')?.addEventListener('click', () => {
      activeCoupon = document.getElementById('coupon-code-input')?.value.trim().toUpperCase() || '';
      refreshPreview();
    });
  }

  await refreshPreview();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('checkout-error');
    if (errEl) errEl.hidden = true;
    const submitBtn = document.getElementById('place-order-btn');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const result = await apiFetch('/orders', {
        method: 'POST',
        body: JSON.stringify({
          customer_email: form.customer_email.value.trim(),
          customer_name: form.customer_name.value.trim(),
          customer_phone: form.customer_phone.value.trim(),
          coupon_code: activeCoupon,
          notes: form.notes.value.trim(),
          shipping_address: {
            full_name: form.customer_name.value.trim(),
            phone: form.customer_phone.value.trim(),
            line1: form.line1.value.trim(),
            line2: form.line2.value.trim(),
            city: form.city.value.trim(),
            state: form.state.value.trim(),
            postal_code: form.postal_code.value.trim(),
            country: form.country.value.trim() || 'India',
          },
        }),
      });

      sessionStorage.setItem('vybe_last_order', JSON.stringify(result));
      await refreshCart();
      window.location.href = `/order-confirmation?ref=${encodeURIComponent(result.order.order_reference)}&email=${encodeURIComponent(result.order.customer_email)}`;
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message;
        errEl.hidden = false;
      }
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

export async function initOrderConfirmationPage() {
  const box = document.getElementById('order-confirmation-box');
  if (!box) return;

  const params = new URLSearchParams(window.location.search);
  const ref = params.get('ref');
  const email = params.get('email');

  let order = null;
  let payment = null;

  try {
    if (ref) {
      order = await apiFetch(`/orders/${encodeURIComponent(ref)}${email ? `?email=${encodeURIComponent(email)}` : ''}`);
    } else {
      const cached = JSON.parse(sessionStorage.getItem('vybe_last_order') || 'null');
      order = cached?.order;
      payment = cached?.payment;
    }
  } catch {
    const cached = JSON.parse(sessionStorage.getItem('vybe_last_order') || 'null');
    order = cached?.order;
    payment = cached?.payment;
  }

  if (!order) {
    box.innerHTML = `<div class="empty-state"><h2>Order Reference Missing</h2><a href="/shop" class="btn btn--primary mt-4">Continue Shopping</a></div>`;
    return;
  }

  const reservationMessage = order.reservation_expires_at
    ? `Your items are reserved until ${new Date(order.reservation_expires_at).toLocaleString()}; unpaid reservations are then released automatically. No payment has been collected.`
    : 'Payment has not been confirmed. No payment has been collected.';

  box.innerHTML = `
    <div style="background:var(--bg-surface); border:1px solid var(--border-subtle); padding:var(--space-7);">
      <span class="eyebrow eyebrow--gold">Order Received</span>
      <h1 style="font-size:clamp(2rem, 4vw, 3.2rem); margin-top:0.35rem;">Thank You, ${escapeHtml(order.customer_name)}</h1>
      <p class="mt-3 text-muted">
        Reference: <strong style="color:var(--color-onyx);">${escapeHtml(order.order_reference)}</strong> ·
        Status: <strong style="text-transform:uppercase;">${escapeHtml(order.status)}</strong> ·
        Payment: <strong style="text-transform:uppercase;">${escapeHtml(order.payment_status)}</strong>
      </p>

      ${
        order.payment_status === 'pending'
          ? `<div class="alert alert--info mt-4">${escapeHtml(reservationMessage)}</div>`
          : ''
      }

      <div class="mt-6" style="border-top:1px solid var(--border-subtle); padding-top:var(--space-5);">
        <h2 style="font-size:var(--text-xl); margin-bottom:var(--space-4);">Pieces Reserved</h2>
        ${(order.order_items || [])
          .map(
            (oi) => `
            <div style="display:flex; justify-content:space-between; padding-block:0.65rem; border-bottom:1px solid var(--border-subtle);">
              <div>
                <strong>${escapeHtml(oi.product_name_snapshot)}</strong>
                <div class="text-muted" style="font-size:0.82rem;">SKU: ${escapeHtml(oi.sku_snapshot)} · ${escapeHtml(oi.colour_snapshot)} / ${escapeHtml(oi.size_snapshot)} × ${oi.quantity}</div>
              </div>
              <span>${formatINR(oi.line_total)}</span>
            </div>
          `
          )
          .join('')}
      </div>

      <div class="mt-5" style="max-width:340px; margin-left:auto;">
        <div class="summary-row"><span>Subtotal</span><span>${formatINR(order.subtotal)}</span></div>
        ${Number(order.discount_amount) > 0 ? `<div class="summary-row text-oxblood"><span>Discount</span><span>−${formatINR(order.discount_amount)}</span></div>` : ''}
        <div class="summary-row"><span>Shipping</span><span>${Number(order.shipping_fee) === 0 ? 'Complimentary' : formatINR(order.shipping_fee)}</span></div>
        <div class="summary-row summary-row--total"><span>Total</span><span>${formatINR(order.total_amount)}</span></div>
      </div>

      <div class="mt-6" style="display:flex; gap:1rem; flex-wrap:wrap;">
        <a href="/orders" class="btn btn--primary">View My Orders</a>
        <a href="/shop" class="btn btn--secondary">Continue Exploring</a>
      </div>
    </div>
  `;
}
