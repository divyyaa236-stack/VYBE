// ==========================================================================
// VYBE — Wishlist State & UI Controller
// Supports guest local persistence + authenticated DB sync + merge
// ==========================================================================
import { apiFetch, escapeHtml, formatINR, getAccessToken, showToast } from './api.js';
import { addToCartAndOpen } from './cart.js';

const GUEST_WISHLIST_KEY = 'vybe_guest_wishlist';
let wishlistIds = new Set();
let wishlistRecords = [];

export function getGuestWishlistIds() {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    return Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveGuestWishlistIds(ids) {
  localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify([...ids]));
}

export function isWishlisted(productId) {
  return wishlistIds.has(productId);
}

export function updateWishlistBadges() {
  document.querySelectorAll('[data-wishlist-count]').forEach((el) => {
    const count = wishlistIds.size;
    el.textContent = String(count);
    el.setAttribute('data-count', String(count));
  });

  document.querySelectorAll('[data-wishlist-toggle]').forEach((btn) => {
    const pid = btn.getAttribute('data-wishlist-toggle');
    const active = wishlistIds.has(pid);
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.setAttribute('aria-label', active ? 'Remove from wishlist' : 'Add to wishlist');
  });
}

export async function refreshWishlist() {
  if (getAccessToken()) {
    try {
      const items = await apiFetch('/wishlist');
      wishlistRecords = items;
      wishlistIds = new Set(items.map((i) => i.product_id));
      updateWishlistBadges();
      return items;
    } catch {
      // Fallback cleanly if session expired
    }
  }

  const ids = getGuestWishlistIds();
  wishlistIds = new Set(ids);
  updateWishlistBadges();
  return ids;
}

export async function toggleWishlist(productId, variantId = null) {
  const currentlyActive = wishlistIds.has(productId);

  if (getAccessToken()) {
    try {
      const items = currentlyActive
        ? await apiFetch(`/wishlist/items/${productId}`, { method: 'DELETE' })
        : await apiFetch('/wishlist/items', {
            method: 'POST',
            body: JSON.stringify({ product_id: productId, variant_id: variantId }),
          });
      wishlistRecords = items;
      wishlistIds = new Set(items.map((i) => i.product_id));
      updateWishlistBadges();
      showToast(currentlyActive ? 'Removed from Wishlist.' : 'Saved to your Wishlist.');
      return !currentlyActive;
    } catch (err) {
      showToast(err.message, 'error');
      return currentlyActive;
    }
  }

  if (currentlyActive) {
    wishlistIds.delete(productId);
    showToast('Removed from Wishlist.');
  } else {
    wishlistIds.add(productId);
    showToast('Saved to Wishlist.');
  }
  saveGuestWishlistIds(wishlistIds);
  updateWishlistBadges();
  return !currentlyActive;
}

export async function initWishlistPage() {
  const container = document.getElementById('wishlist-grid');
  const emptyEl = document.getElementById('wishlist-empty');
  const statusEl = document.getElementById('wishlist-status');
  if (!container) return;

  let products = [];
  if (getAccessToken()) {
    const records = await refreshWishlist();
    products = records.map((r) => r.product).filter(Boolean);
  } else {
    const ids = getGuestWishlistIds();
    if (ids.length > 0) {
      const res = await apiFetch('/products?limit=100');
      products = res.items.filter((p) => ids.includes(p.id));
    }
  }

  if (statusEl) {
    statusEl.textContent = `${products.length} saved piece${products.length === 1 ? '' : 's'}`;
  }

  if (!products.length) {
    container.innerHTML = '';
    if (emptyEl) emptyEl.hidden = false;
    return;
  }

  if (emptyEl) emptyEl.hidden = true;
  container.innerHTML = products
    .map((p) => {
      const primaryImg = p.images?.[0]?.url || '/assets/images/products/silk-gown-front.webp';
      const firstInStock = p.variants?.find((v) => v.stock > 0);
      return `
        <article class="product-card" data-product-id="${escapeHtml(p.id)}">
          <a href="/product/${escapeHtml(p.slug)}" class="product-card__media">
            <img class="product-card__img product-card__img--primary" src="${escapeHtml(primaryImg)}" alt="${escapeHtml(p.name)}" loading="lazy" width="450" height="600">
          </a>
          <div class="product-card__info">
            <span class="product-card__category">${escapeHtml(p.category?.name || 'VYBE')}</span>
            <a href="/product/${escapeHtml(p.slug)}" class="product-card__title">${escapeHtml(p.name)}</a>
            <div class="product-card__price">${formatINR(p.base_price)}</div>
            <div class="mt-3" style="display:flex; gap:0.5rem; flex-wrap:wrap;">
              ${
                firstInStock
                  ? `<button type="button" class="btn btn--primary btn--sm" data-move-bag="${escapeHtml(firstInStock.id)}" data-remove-pid="${escapeHtml(p.id)}">Move to Bag (${escapeHtml(firstInStock.size)})</button>`
                  : `<span class="text-muted" style="font-size:0.75rem;">Out of stock</span>`
              }
              <button type="button" class="btn btn--secondary btn--sm" data-wishlist-remove="${escapeHtml(p.id)}">Remove</button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  container.querySelectorAll('[data-wishlist-remove]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await toggleWishlist(btn.getAttribute('data-wishlist-remove'));
      await initWishlistPage();
    });
  });

  container.querySelectorAll('[data-move-bag]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const variantId = btn.getAttribute('data-move-bag');
      const pid = btn.getAttribute('data-remove-pid');
      await addToCartAndOpen(variantId, 1);
      await toggleWishlist(pid);
      await initWishlistPage();
    });
  });
}
