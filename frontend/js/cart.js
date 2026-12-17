// ==========================================================================
// VYBE — Shopping Bag (Slide-out Drawer & Full Cart Page)
// ==========================================================================
import { apiFetch, escapeHtml, formatINR, showToast } from './api.js';

let currentCart = {
  items: [],
  item_count: 0,
  subtotal: 0,
  shipping_fee: 0,
  free_shipping_threshold: 15000,
  estimated_total: 0,
};

export function getCurrentCart() {
  return currentCart;
}

export async function refreshCart() {
  try {
    currentCart = await apiFetch('/cart');
  } catch {
    // Keep existing fallback
  }
  renderCartDrawer();
  updateCartBadges();
  if (document.getElementById('cart-page-container')) {
    renderCartPage();
  }
  return currentCart;
}

export function updateCartBadges() {
  document.querySelectorAll('[data-cart-count]').forEach((el) => {
    el.textContent = String(currentCart.item_count || 0);
    el.setAttribute('data-count', String(currentCart.item_count || 0));
  });
}

export async function addToCartAndOpen(variantId, quantity = 1) {
  try {
    currentCart = await apiFetch('/cart/items', {
      method: 'POST',
      body: JSON.stringify({ variant_id: variantId, quantity }),
    });
    renderCartDrawer();
    updateCartBadges();
    openCartDrawer();
    showToast('Added to your shopping bag.');
    return currentCart;
  } catch (err) {
    showToast(err.message, 'error');
    throw err;
  }
}

export async function addCompleteLook(items) {
  try {
    currentCart = await apiFetch('/cart/looks', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
    renderCartDrawer();
    updateCartBadges();
    openCartDrawer();
    showToast('Complete look added to your shopping bag.');
    return currentCart;
  } catch (err) {
    showToast(err.message, 'error');
    throw err;
  }
}

async function handleQtyChange(itemId, nextQty) {
  try {
    if (nextQty <= 0) {
      currentCart = await apiFetch(`/cart/items/${itemId}`, { method: 'DELETE' });
    } else {
      currentCart = await apiFetch(`/cart/items/${itemId}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity: nextQty }),
      });
    }
    renderCartDrawer();
    updateCartBadges();
    if (document.getElementById('cart-page-container')) renderCartPage();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleRemoveItem(itemId) {
  try {
    currentCart = await apiFetch(`/cart/items/${itemId}`, { method: 'DELETE' });
    renderCartDrawer();
    updateCartBadges();
    if (document.getElementById('cart-page-container')) renderCartPage();
    showToast('Item removed from bag.');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderCartItemMarkup(item) {
  return `
    <div class="cart-item" data-cart-item-id="${escapeHtml(item.id)}">
      <a href="/product/${escapeHtml(item.product_slug)}">
        <img class="cart-item__img" src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.product_name)}">
      </a>
      <div>
        <div style="display:flex; justify-content:space-between; gap:0.5rem;">
          <a href="/product/${escapeHtml(item.product_slug)}" style="font-family:var(--font-display); font-size:1.15rem;">
            ${escapeHtml(item.product_name)}
          </a>
          <button type="button" class="text-muted" style="font-size:0.75rem;" data-cart-remove="${escapeHtml(item.id)}" aria-label="Remove ${escapeHtml(item.product_name)}">
            Remove
          </button>
        </div>
        <p class="text-muted" style="font-size:0.8rem; margin-top:0.2rem;">
          ${escapeHtml(item.colour)} · Size ${escapeHtml(item.size)}
        </p>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:0.75rem;">
          <div class="qty-control">
            <button type="button" data-cart-qty="${escapeHtml(item.id)}" data-next="${item.quantity - 1}" aria-label="Decrease quantity">−</button>
            <span>${item.quantity}</span>
            <button type="button" data-cart-qty="${escapeHtml(item.id)}" data-next="${item.quantity + 1}" aria-label="Increase quantity">+</button>
          </div>
          <span style="font-weight:500; font-size:0.9rem;">${formatINR(item.line_total)}</span>
        </div>
      </div>
    </div>
  `;
}

function bindCartLineEvents(root) {
  root.querySelectorAll('[data-cart-qty]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handleQtyChange(btn.getAttribute('data-cart-qty'), Number(btn.getAttribute('data-next')));
    });
  });
  root.querySelectorAll('[data-cart-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handleRemoveItem(btn.getAttribute('data-cart-remove'));
    });
  });
}

export function renderCartDrawer() {
  const body = document.getElementById('cart-drawer-body');
  const footer = document.getElementById('cart-drawer-footer');
  if (!body || !footer) return;

  if (!currentCart.items.length) {
    body.innerHTML = `
      <div class="empty-state" style="border:none; background:transparent;">
        <h3>Your Bag is Empty</h3>
        <p class="text-muted" style="font-size:0.9rem;">Explore our newest silhouettes and curated looks.</p>
        <a href="/shop" class="btn btn--primary mt-4">Explore Collection</a>
      </div>
    `;
    footer.innerHTML = '';
    return;
  }

  const remaining = Math.max(0, currentCart.free_shipping_threshold - currentCart.subtotal);
  body.innerHTML = `
    <p class="text-muted" style="font-size:0.78rem; padding-bottom:0.75rem; border-bottom:1px solid var(--border-subtle);">
      ${
        remaining === 0
          ? 'You qualify for complimentary insured courier delivery.'
          : `Add ${formatINR(remaining)} more for complimentary insured delivery.`
      }
    </p>
    ${currentCart.items.map(renderCartItemMarkup).join('')}
  `;
  bindCartLineEvents(body);

  footer.innerHTML = `
    <div class="summary-row">
      <span>Subtotal</span>
      <strong>${formatINR(currentCart.subtotal)}</strong>
    </div>
    <div class="summary-row text-muted">
      <span>Estimated Shipping</span>
      <span>${currentCart.shipping_fee === 0 ? 'Complimentary' : formatINR(currentCart.shipping_fee)}</span>
    </div>
    <div style="display:grid; gap:0.65rem; margin-top:1rem;">
      <a href="/checkout" class="btn btn--primary btn--full">Proceed to Checkout</a>
      <a href="/cart" class="btn btn--secondary btn--full">View Full Bag</a>
    </div>
  `;
}

export function renderCartPage() {
  const container = document.getElementById('cart-page-container');
  if (!container) return;

  if (!currentCart.items.length) {
    container.innerHTML = `
      <div class="empty-state">
        <h2>Your Shopping Bag is Empty</h2>
        <p class="text-muted">Discover architectural tailoring, mulberry silk dresses, and curated looks.</p>
        <div class="mt-5" style="display:flex; justify-content:center; gap:1rem; flex-wrap:wrap;">
          <a href="/shop" class="btn btn--primary">Shop All</a>
          <a href="/shop-the-look" class="btn btn--secondary">Shop the Look</a>
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="checkout-grid">
      <div style="background:var(--bg-surface); border:1px solid var(--border-subtle); padding:var(--space-5);">
        <h2 style="font-size:var(--text-xl); padding-bottom:var(--space-3); border-bottom:1px solid var(--border-subtle);">
          Selected Pieces (${currentCart.item_count})
        </h2>
        ${currentCart.items.map(renderCartItemMarkup).join('')}
      </div>
      <aside class="summary-box">
        <h2 style="font-size:var(--text-xl); margin-bottom:var(--space-4);">Order Summary</h2>
        <div class="summary-row">
          <span>Subtotal</span>
          <span>${formatINR(currentCart.subtotal)}</span>
        </div>
        <div class="summary-row">
          <span>Insured Courier</span>
          <span>${currentCart.shipping_fee === 0 ? 'Complimentary' : formatINR(currentCart.shipping_fee)}</span>
        </div>
        <div class="summary-row summary-row--total">
          <span>Estimated Total</span>
          <span>${formatINR(currentCart.estimated_total)}</span>
        </div>
        <p class="text-muted mt-3" style="font-size:0.78rem;">
          Privilege codes and delivery addresses are applied during checkout. All amounts are verified on the server.
        </p>
        <a href="/checkout" class="btn btn--primary btn--full mt-5">Continue to Checkout</a>
      </aside>
    </div>
  `;
  bindCartLineEvents(container);
}

let lastFocusedBeforeDrawer = null;

export function openCartDrawer() {
  const drawer = document.getElementById('cart-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  if (!drawer || !backdrop) return;
  lastFocusedBeforeDrawer = document.activeElement;
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
  backdrop.classList.add('is-open');
  const closeBtn = drawer.querySelector('[data-close-drawer]');
  if (closeBtn) closeBtn.focus();
}

export function closeAllOverlays() {
  document.querySelectorAll('.drawer.is-open, .search-overlay.is-open, .modal.is-open').forEach((el) => {
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
  });
  const backdrop = document.getElementById('drawer-backdrop');
  if (backdrop) backdrop.classList.remove('is-open');
  if (lastFocusedBeforeDrawer && typeof lastFocusedBeforeDrawer.focus === 'function') {
    lastFocusedBeforeDrawer.focus();
    lastFocusedBeforeDrawer = null;
  }
}
