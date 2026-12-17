// ==========================================================================
// VYBE — Shared Header/Footer Shell, Mega-Menu, Search Overlay, Scroll Reveals
// ==========================================================================
import { apiFetch, escapeHtml, formatINR, getStoredUser } from './api.js';
import { closeAllOverlays, openCartDrawer } from './cart.js';

export function mountSharedShell() {
  const headerMount = document.getElementById('vybe-header');
  const footerMount = document.getElementById('vybe-footer');
  const user = getStoredUser();

  if (headerMount) {
    headerMount.innerHTML = `
      <a class="skip-link" href="#main-content">Skip to main content</a>
      <div class="announcement-bar">
        <span>AUTUMN / WINTER ATELIER</span> &nbsp;·&nbsp; Complimentary insured delivery across India above ₹15,000
      </div>
      <header class="site-header" role="banner">
        <div class="site-header__inner">
          <button type="button" class="icon-btn mobile-menu-toggle" id="mobile-menu-open" aria-label="Open navigation menu" aria-expanded="false">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 7h18M3 12h18M3 17h18"/></svg>
          </button>

          <nav class="site-nav" aria-label="Primary Navigation">
            <div class="site-nav__item">
              <a href="/new-arrivals" class="site-nav__link">New In</a>
            </div>
            <div class="site-nav__item">
              <a href="/clothing" class="site-nav__link">Clothing</a>
              <div class="mega-menu" aria-label="Clothing categories">
                <div class="mega-menu__grid">
                  <div>
                    <p class="mega-menu__heading">Ready to Wear</p>
                    <ul class="mega-menu__list">
                      <li><a href="/shop">Shop All Pieces</a></li>
                      <li><a href="/dresses">Dresses &amp; Gowns</a></li>
                      <li><a href="/tops">Silk &amp; Merino Tops</a></li>
                      <li><a href="/bottoms">Tailored Trousers &amp; Skirts</a></li>
                      <li><a href="/outerwear">Cashmere &amp; Outerwear</a></li>
                      <li><a href="/accessories">Leather &amp; Silk Accessories</a></li>
                    </ul>
                  </div>
                  <div>
                    <p class="mega-menu__heading">Curated Edits</p>
                    <ul class="mega-menu__list">
                      <li><a href="/collections/evening-atelier">Evening Atelier</a></li>
                      <li><a href="/collections/monochrome-tailoring">Monochrome Tailoring</a></li>
                      <li><a href="/collections/ivory-studio">Ivory Studio</a></li>
                      <li><a href="/collections/modern-heritage">Modern Heritage</a></li>
                    </ul>
                  </div>
                  <a href="/shop-the-look" class="mega-menu__feature">
                    <img src="/assets/images/looks/look-01-midnight.webp" alt="Evening Atelier Look">
                    <div>
                      <span class="eyebrow eyebrow--gold">Signature Edit</span>
                      <p style="font-family:var(--font-display); font-size:1.35rem; margin-top:0.25rem;">Shop the Look</p>
                      <p class="text-muted" style="font-size:0.8rem; margin-top:0.25rem;">Explore styled silhouettes and add complete outfits to your bag.</p>
                    </div>
                  </a>
                </div>
              </div>
            </div>
            <div class="site-nav__item">
              <a href="/collections" class="site-nav__link">Collections</a>
            </div>
            <div class="site-nav__item">
              <a href="/shop-the-look" class="site-nav__link">Shop the Look</a>
            </div>
          </nav>

          <a href="/" class="brand-wordmark" aria-label="VYBE Home">VYBE</a>

          <div class="header-actions">
            <button type="button" class="icon-btn" id="search-open-btn" aria-label="Search VYBE">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
            </button>
            <a href="${user ? '/account' : '/login'}" class="icon-btn" aria-label="${user ? 'My Account' : 'Sign In'}">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.8-3.8 5-5.5 8-5.5s6.2 1.7 8 5.5"/></svg>
            </a>
            <a href="/wishlist" class="icon-btn" aria-label="Wishlist">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 20.5s-7.5-4.7-9.2-9.4C1.5 7.4 4.2 4.5 7.6 4.5c2 0 3.6 1 4.4 2.4.8-1.4 2.4-2.4 4.4-2.4 3.4 0 6.1 2.9 4.8 6.6-1.7 4.7-9.2 9.4-9.2 9.4z"/></svg>
              <span class="icon-btn__badge" data-wishlist-count data-count="0">0</span>
            </a>
            <button type="button" class="icon-btn" id="cart-open-btn" aria-label="Open Shopping Bag">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 8h12l1.2 12H4.8L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
              <span class="icon-btn__badge" data-cart-count data-count="0">0</span>
            </button>
          </div>
        </div>
      </header>

      <!-- Shared Backdrop -->
      <div class="drawer-backdrop" id="drawer-backdrop"></div>

      <!-- Mobile Navigation Drawer -->
      <aside class="drawer drawer--left" id="mobile-nav-drawer" aria-label="Mobile Navigation" aria-hidden="true">
        <div class="drawer__header">
          <span class="brand-wordmark" style="font-size:1.4rem;">VYBE</span>
          <button type="button" class="icon-btn" data-close-drawer aria-label="Close navigation menu">✕</button>
        </div>
        <div class="drawer__body">
          <ul style="display:grid; gap:0.85rem; font-size:1.1rem; font-family:var(--font-display);">
            <li><a href="/new-arrivals">New In</a></li>
            <li><a href="/shop">Shop All</a></li>
            <li><a href="/dresses">Dresses</a></li>
            <li><a href="/tops">Tops</a></li>
            <li><a href="/bottoms">Bottoms</a></li>
            <li><a href="/outerwear">Outerwear</a></li>
            <li><a href="/accessories">Accessories</a></li>
            <li><a href="/collections">Collections</a></li>
            <li><a href="/shop-the-look">Shop the Look</a></li>
          </ul>
          <hr style="border:0; border-top:1px solid var(--border-subtle); margin-block:var(--space-5);">
          <ul style="display:grid; gap:0.7rem; font-size:0.85rem; text-transform:uppercase; letter-spacing:var(--tracking-wide);">
            <li><a href="/wishlist">Wishlist</a></li>
            <li><a href="/cart">Shopping Bag</a></li>
            <li><a href="${user ? '/account' : '/login'}">${user ? 'My Account' : 'Sign In / Register'}</a></li>
            <li><a href="/orders">My Orders</a></li>
            <li><a href="/about">Our Story</a></li>
            <li><a href="/contact">Contact Us</a></li>
            ${user?.role === 'admin' ? '<li><a href="/admin" class="text-oxblood">Admin Studio</a></li>' : ''}
          </ul>
        </div>
      </aside>

      <!-- Sliding Cart Drawer -->
      <aside class="drawer drawer--right" id="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title" aria-hidden="true">
        <div class="drawer__header">
          <h2 class="drawer__title" id="cart-drawer-title">Shopping Bag</h2>
          <button type="button" class="icon-btn" data-close-drawer aria-label="Close shopping bag">✕</button>
        </div>
        <div class="drawer__body" id="cart-drawer-body"></div>
        <div class="drawer__footer" id="cart-drawer-footer"></div>
      </aside>

      <!-- Animated Search Overlay -->
      <div class="search-overlay" id="search-overlay" role="dialog" aria-modal="true" aria-label="Search Products" aria-hidden="true">
        <div class="container">
          <form class="search-overlay__form" id="search-overlay-form" action="/search" method="GET">
            <label for="search-overlay-input" class="sr-only">Search garments</label>
            <input id="search-overlay-input" name="q" type="search" class="search-overlay__input" placeholder="Search silk gowns, cashmere coats, tailored trousers..." autocomplete="off">
            <button type="submit" class="btn btn--primary btn--sm">Search</button>
            <button type="button" class="icon-btn" data-close-drawer aria-label="Close search">✕</button>
          </form>
          <div id="search-overlay-status" class="text-muted mt-3" style="font-size:0.85rem;"></div>
          <div class="search-overlay__results" id="search-overlay-results"></div>
        </div>
      </div>
    `;
  }

  if (footerMount) {
    footerMount.innerHTML = `
      <footer class="site-footer" role="contentinfo">
        <div class="container">
          <div class="footer-grid">
            <div>
              <div class="footer-brand__wordmark">VYBE</div>
              <p class="mt-3" style="color:var(--color-gold); font-size:0.75rem; letter-spacing:0.18em; text-transform:uppercase;">OWN THE MOMENT.</p>
              <p class="mt-4" style="color:var(--color-stone); font-size:0.9rem; max-width:340px;">
                Contemporary luxury womenswear crafted in natural mulberry silk, double-faced cashmere, and Italian virgin wool.
              </p>
              <p class="mt-4" style="color:var(--color-stone-dark); font-size:0.8rem;">
                Atelier Concierge: concierge@vybe.luxury · +91 22 4001 8800
              </p>
            </div>
            <div>
              <h3 class="footer-heading">Shop</h3>
              <ul class="footer-links">
                <li><a href="/new-arrivals">New Arrivals</a></li>
                <li><a href="/dresses">Dresses</a></li>
                <li><a href="/tops">Tops</a></li>
                <li><a href="/bottoms">Bottoms</a></li>
                <li><a href="/outerwear">Outerwear</a></li>
                <li><a href="/accessories">Accessories</a></li>
                <li><a href="/shop-the-look">Shop the Look</a></li>
              </ul>
            </div>
            <div>
              <h3 class="footer-heading">Client Services</h3>
              <ul class="footer-links">
                <li><a href="/account">My Account</a></li>
                <li><a href="/orders">My Orders</a></li>
                <li><a href="/wishlist">Wishlist</a></li>
                <li><a href="/shipping-policy">Shipping &amp; Delivery</a></li>
                <li><a href="/returns-policy">Returns &amp; Refunds</a></li>
                <li><a href="/faq">FAQ</a></li>
                <li><a href="/contact">Contact Us</a></li>
              </ul>
            </div>
            <div>
              <h3 class="footer-heading">Maison VYBE</h3>
              <ul class="footer-links">
                <li><a href="/about">Our Story</a></li>
                <li><a href="/collections">Collections</a></li>
                <li><a href="/privacy-policy">Privacy Policy</a></li>
                <li><a href="/terms">Terms &amp; Conditions</a></li>
                ${user?.role === 'admin' ? '<li><a href="/admin">Admin Studio</a></li>' : ''}
              </ul>
            </div>
          </div>
          <div class="footer-bottom">
            <p>&copy; ${new Date().getFullYear()} VYBE Atelier. All rights reserved.</p>
            <div style="display:flex; gap:1.25rem;">
              <a href="https://instagram.com" target="_blank" rel="noopener noreferrer">Instagram</a>
              <a href="https://pinterest.com" target="_blank" rel="noopener noreferrer">Pinterest</a>
              <a href="/contact">Private Appointments</a>
            </div>
          </div>
        </div>
      </footer>
    `;
  }

  bindHeaderInteractions();
}

function bindHeaderInteractions() {
  const backdrop = document.getElementById('drawer-backdrop');
  const mobileDrawer = document.getElementById('mobile-nav-drawer');
  const searchOverlay = document.getElementById('search-overlay');
  const searchInput = document.getElementById('search-overlay-input');

  document.getElementById('mobile-menu-open')?.addEventListener('click', () => {
    mobileDrawer?.classList.add('is-open');
    mobileDrawer?.setAttribute('aria-hidden', 'false');
    backdrop?.classList.add('is-open');
  });

  document.getElementById('cart-open-btn')?.addEventListener('click', () => {
    openCartDrawer();
  });

  document.getElementById('search-open-btn')?.addEventListener('click', () => {
    searchOverlay?.classList.add('is-open');
    searchOverlay?.setAttribute('aria-hidden', 'false');
    backdrop?.classList.add('is-open');
    setTimeout(() => searchInput?.focus(), 120);
  });

  backdrop?.addEventListener('click', closeAllOverlays);
  document.querySelectorAll('[data-close-drawer]').forEach((btn) => {
    btn.addEventListener('click', closeAllOverlays);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllOverlays();
  });

  // Debounced live search inside overlay
  let searchTimer = null;
  searchInput?.addEventListener('input', () => {
    clearTimeout(searchTimer);
    const term = searchInput.value.trim();
    const resultsEl = document.getElementById('search-overlay-results');
    const statusEl = document.getElementById('search-overlay-status');
    if (!term) {
      if (resultsEl) resultsEl.innerHTML = '';
      if (statusEl) statusEl.textContent = '';
      return;
    }

    searchTimer = setTimeout(async () => {
      try {
        if (statusEl) statusEl.textContent = 'Searching VYBE archive...';
        const data = await apiFetch(`/products?q=${encodeURIComponent(term)}&limit=4`);
        if (!data.items.length) {
          if (statusEl) statusEl.textContent = `No pieces matched “${term}”. Try “silk”, “cashmere”, or “blazer”.`;
          if (resultsEl) resultsEl.innerHTML = '';
          return;
        }
        if (statusEl) statusEl.textContent = `Showing ${data.items.length} of ${data.pagination.total} results`;
        if (resultsEl) {
          resultsEl.innerHTML = data.items
            .map(
              (p) => `
              <a href="/product/${escapeHtml(p.slug)}" class="product-card" style="gap:0.5rem;">
                <div class="product-card__media">
                  <img class="product-card__img" src="${escapeHtml(p.images?.[0]?.url || '')}" alt="${escapeHtml(p.name)}">
                </div>
                <span class="product-card__title" style="font-size:1.05rem;">${escapeHtml(p.name)}</span>
                <span class="product-card__price">${formatINR(p.base_price)}</span>
              </a>
            `
            )
            .join('');
        }
      } catch {
        if (statusEl) statusEl.textContent = 'Unable to search right now.';
      }
    }, 260);
  });
}

export function initScrollReveals() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  els.forEach((el) => observer.observe(el));
}

export function initAccordions(root = document) {
  root.querySelectorAll('[data-accordion-trigger]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const expanded = trigger.getAttribute('aria-expanded') === 'true';
      const panelId = trigger.getAttribute('aria-controls');
      const panel = document.getElementById(panelId);
      trigger.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      const indicator = trigger.querySelector('[data-accordion-icon]');
      if (indicator) indicator.textContent = expanded ? '+' : '−';
      if (panel) panel.hidden = expanded;
    });
  });
}
