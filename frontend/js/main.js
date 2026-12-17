// ==========================================================================
// VYBE — Main Entry Bootloader
// ==========================================================================
import { apiFetch, escapeHtml, showToast } from './api.js';
import { refreshCart } from './cart.js';
import { refreshWishlist } from './wishlist.js';
import { mountSharedShell, initScrollReveals, initAccordions } from './interactions.js';
import { renderProductCard, bindProductCardEvents, initCatalogPage, initProductDetailPage, initSearchPage } from './products.js';
import { initShopTheLook } from './lookbook.js';
import { initLoginPage, initRegisterPage, initResetPasswordPage } from './auth.js';
import { initCheckoutPage, initOrderConfirmationPage } from './checkout.js';
import { initAccountPage, initOrdersPage } from './account.js';
import { initAdminDashboard } from './admin.js';

async function initHomepage() {
  const newArrivalsGrid = document.getElementById('home-new-arrivals');
  const collectionsGrid = document.getElementById('home-collections');
  const newsletterForm = document.getElementById('newsletter-form');

  if (newArrivalsGrid) {
    try {
      const data = await apiFetch('/products?newArrivals=true&limit=4');
      newArrivalsGrid.innerHTML = data.items.map(renderProductCard).join('');
      bindProductCardEvents(newArrivalsGrid);
    } catch {
      newArrivalsGrid.innerHTML = '<p class="text-muted">Unable to load new arrivals.</p>';
    }
  }

  if (collectionsGrid) {
    try {
      const cols = await apiFetch('/collections');
      collectionsGrid.innerHTML = cols
        .slice(0, 3)
        .map(
          (col, idx) => `
          <a href="/collections/${escapeHtml(col.slug)}" class="collection-tile ${idx === 0 ? 'collection-tile--wide' : ''}">
            <img src="${escapeHtml(col.banner_image_url)}" alt="${escapeHtml(col.name)}" loading="lazy">
            <div class="collection-tile__overlay">
              <span class="eyebrow" style="color:var(--color-gold);">Curated Edit</span>
              <h3 class="collection-tile__title">${escapeHtml(col.name)}</h3>
              <p style="font-size:0.88rem; color:var(--color-stone-light); margin-top:0.25rem;">${escapeHtml(col.subtitle)}</p>
            </div>
          </a>
        `
        )
        .join('');
    } catch {
      // Ignore
    }
  }

  await initShopTheLook('home-look-showcase');

  if (newsletterForm) {
    newsletterForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = newsletterForm.email.value.trim();
      const feedback = document.getElementById('newsletter-feedback');
      try {
        await apiFetch('/newsletter', {
          method: 'POST',
          body: JSON.stringify({ email, source: 'homepage_newsletter' }),
        });
        if (feedback) {
          feedback.className = 'alert alert--success mt-4';
          feedback.textContent = 'Welcome to the VYBE Private Client List. You will receive early access to upcoming Atelier drops.';
          feedback.hidden = false;
        }
        newsletterForm.reset();
        showToast('Subscribed to VYBE Atelier.');
      } catch (err) {
        if (feedback) {
          feedback.className = 'alert alert--error mt-4';
          feedback.textContent = err.message;
          feedback.hidden = false;
        }
      }
    });
  }
}

async function initCollectionsPage() {
  const grid = document.getElementById('collections-directory-grid');
  if (grid) {
    try {
      const cols = await apiFetch('/collections');
      grid.innerHTML = cols
        .map(
          (c) => `
          <a href="/collections/${escapeHtml(c.slug)}" class="collection-tile">
            <img src="${escapeHtml(c.banner_image_url)}" alt="${escapeHtml(c.name)}" loading="lazy">
            <div class="collection-tile__overlay">
              <span class="eyebrow" style="color:var(--color-gold);">${escapeHtml(c.subtitle)}</span>
              <h2 class="collection-tile__title">${escapeHtml(c.name)}</h2>
            </div>
          </a>
        `
        )
        .join('');
    } catch {
      // Ignore
    }
  }
  await initCatalogPage();
}

function initContactPage() {
  const form = document.getElementById('contact-form');
  const feedback = document.getElementById('contact-feedback');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (feedback) {
      feedback.className = 'alert alert--success mt-4';
      feedback.textContent = 'Thank you for contacting VYBE Atelier Concierge. Our client advisor will respond within 24 hours.';
      feedback.hidden = false;
    }
    form.reset();
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  mountSharedShell();
  await Promise.all([refreshCart(), refreshWishlist()]);

  const page = document.body.dataset.page || '';
  if (page === 'home') await initHomepage();
  else if (page === 'shop') await initCatalogPage();
  else if (page === 'collections') await initCollectionsPage();
  else if (page === 'product') await initProductDetailPage();
  else if (page === 'shop-the-look') await initShopTheLook('shop-the-look-mount');
  else if (page === 'search') await initSearchPage();
  else if (page === 'wishlist') {
    const { initWishlistPage } = await import('./wishlist.js');
    await initWishlistPage();
  } else if (page === 'checkout') await initCheckoutPage();
  else if (page === 'order-confirmation') await initOrderConfirmationPage();
  else if (page === 'login') await initLoginPage();
  else if (page === 'register') initRegisterPage();
  else if (page === 'reset-password') initResetPasswordPage();
  else if (page === 'account') await initAccountPage();
  else if (page === 'orders') await initOrdersPage();
  else if (page === 'admin') await initAdminDashboard();
  else if (page === 'contact') initContactPage();

  initAccordions();
  initScrollReveals();
});
