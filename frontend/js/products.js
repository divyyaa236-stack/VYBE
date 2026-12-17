// ==========================================================================
// VYBE — Product Cards, Catalog Filters, Quick View & Product Detail Page
// ==========================================================================
import { apiFetch, escapeHtml, formatINR, getAccessToken, showToast } from './api.js';
import { addToCartAndOpen } from './cart.js';
import { isWishlisted, toggleWishlist, updateWishlistBadges } from './wishlist.js';
import { initAccordions } from './interactions.js';

export function renderProductCard(product) {
  const images = product.images || [];
  const primaryImg = images[0]?.url || '/assets/images/products/silk-gown-front.webp';
  const altImg = images[1]?.url || '';
  const hasSale = product.compare_at_price && product.compare_at_price > product.base_price;
  const activeWish = isWishlisted(product.id);

  return `
    <article class="product-card" data-product-id="${escapeHtml(product.id)}">
      <div class="product-card__media">
        <a href="/product/${escapeHtml(product.slug)}" aria-label="${escapeHtml(product.name)}">
          <img class="product-card__img product-card__img--primary" src="${escapeHtml(primaryImg)}" alt="${escapeHtml(images[0]?.alt_text || product.name)}" loading="lazy" width="450" height="600">
          ${altImg ? `<img class="product-card__img product-card__img--alt" src="${escapeHtml(altImg)}" alt="${escapeHtml(images[1]?.alt_text || product.name)}" loading="lazy" width="450" height="600">` : ''}
        </a>
        ${
          !product.in_stock
            ? `<span class="product-card__badge">Sold Out</span>`
            : hasSale
            ? `<span class="product-card__badge product-card__badge--sale">Archive Sale</span>`
            : product.is_new_arrival
            ? `<span class="product-card__badge">New In</span>`
            : ''
        }
        <div class="product-card__actions">
          <button type="button" class="wishlist-btn ${activeWish ? 'is-active' : ''}" data-wishlist-toggle="${escapeHtml(product.id)}" aria-pressed="${activeWish ? 'true' : 'false'}" aria-label="${activeWish ? 'Remove from wishlist' : 'Add to wishlist'}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="${activeWish ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6"><path d="M12 20.5s-7.5-4.7-9.2-9.4C1.5 7.4 4.2 4.5 7.6 4.5c2 0 3.6 1 4.4 2.4.8-1.4 2.4-2.4 4.4-2.4 3.4 0 6.1 2.9 4.8 6.6-1.7 4.7-9.2 9.4-9.2 9.4z"/></svg>
          </button>
        </div>
        <button type="button" class="product-card__quick" data-quick-view="${escapeHtml(product.slug)}">Quick View</button>
      </div>
      <div class="product-card__info">
        <span class="product-card__category">${escapeHtml(product.category?.name || 'VYBE')}</span>
        <a href="/product/${escapeHtml(product.slug)}" class="product-card__title">${escapeHtml(product.name)}</a>
        <div class="product-card__price">
          ${
            hasSale
              ? `<span class="price--sale">${formatINR(product.base_price)}</span><span class="price--compare">${formatINR(product.compare_at_price)}</span>`
              : `<span>${formatINR(product.base_price)}</span>`
          }
        </div>
      </div>
    </article>
  `;
}

export function bindProductCardEvents(root = document) {
  root.querySelectorAll('[data-wishlist-toggle]').forEach((btn) => {
    if (btn.dataset.bound) return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      const pid = btn.getAttribute('data-wishlist-toggle');
      await toggleWishlist(pid);
      updateWishlistBadges();
      const svg = btn.querySelector('svg');
      if (svg) svg.setAttribute('fill', btn.classList.contains('is-active') ? 'currentColor' : 'none');
    });
  });

  root.querySelectorAll('[data-quick-view]').forEach((btn) => {
    if (btn.dataset.bound) return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', () => openQuickView(btn.getAttribute('data-quick-view')));
  });
}

async function openQuickView(slug) {
  let modal = document.getElementById('vybe-quick-view-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'vybe-quick-view-modal';
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-hidden', 'true');
    document.body.appendChild(modal);
  }

  try {
    const { product } = await apiFetch(`/products/${encodeURIComponent(slug)}`);
    const primaryImg = product.images?.[0]?.url || '';
    const availableVariants = product.variants || [];
    const firstInStock = availableVariants.find((v) => v.stock > 0);

    modal.innerHTML = `
      <div class="drawer-backdrop is-open" data-close-qv></div>
      <div class="modal__dialog">
        <button type="button" class="icon-btn modal__close" data-close-qv aria-label="Close quick view">✕</button>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:var(--space-6); align-items:start;">
          <img src="${escapeHtml(primaryImg)}" alt="${escapeHtml(product.name)}" style="aspect-ratio:3/4; width:100%; object-fit:cover; border:1px solid var(--border-subtle);">
          <div>
            <span class="eyebrow">${escapeHtml(product.category?.name || '')}</span>
            <h2 style="font-size:var(--text-2xl); margin-top:0.3rem;">${escapeHtml(product.name)}</h2>
            <p class="mt-2" style="font-size:var(--text-md); font-weight:500;">${formatINR(product.base_price)}</p>
            <p class="text-muted mt-4" style="font-size:0.92rem;">${escapeHtml(product.description)}</p>
            <div class="form-group mt-5">
              <label for="qv-variant-select" class="form-label">Select Size &amp; Colour</label>
              <select id="qv-variant-select" class="form-select">
                ${availableVariants
                  .map(
                    (v) =>
                      `<option value="${escapeHtml(v.id)}" ${v.stock <= 0 ? 'disabled' : ''} ${
                        firstInStock?.id === v.id ? 'selected' : ''
                      }>${escapeHtml(v.colour)} — Size ${escapeHtml(v.size)} ${v.stock <= 0 ? '(Sold Out)' : `(${v.stock} available)`}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div style="display:grid; gap:0.75rem; margin-top:var(--space-4);">
              <button type="button" class="btn btn--primary btn--full" id="qv-add-btn" ${!firstInStock ? 'disabled' : ''}>
                ${firstInStock ? 'Add to Shopping Bag' : 'Out of Stock'}
              </button>
              <a href="/product/${escapeHtml(product.slug)}" class="btn btn--secondary btn--full">View Full Details</a>
            </div>
          </div>
        </div>
      </div>
    `;

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');

    modal.querySelectorAll('[data-close-qv]').forEach((el) =>
      el.addEventListener('click', () => {
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
      })
    );

    modal.querySelector('#qv-add-btn')?.addEventListener('click', async () => {
      const vid = modal.querySelector('#qv-variant-select')?.value;
      if (!vid) return;
      modal.classList.remove('is-open');
      await addToCartAndOpen(vid, 1);
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Catalog Listing & Filters (/shop, /dresses, /tops, /bottoms, /outerwear, /accessories, /new-arrivals, /collections)
export async function initCatalogPage() {
  const grid = document.getElementById('catalog-grid');
  if (!grid) return;

  const path = window.location.pathname.replace(/\/+$/, '') || '/shop';
  const params = new URLSearchParams(window.location.search);

  let routeCategory = params.get('category') || '';
  let routeCollection = params.get('collection') || '';
  let routeNewArrivals = params.get('newArrivals') || '';

  if (['/dresses', '/tops', '/bottoms', '/outerwear', '/accessories', '/clothing'].includes(path)) {
    routeCategory = path.slice(1);
  } else if (path === '/new-arrivals') {
    routeNewArrivals = 'true';
  } else if (path.startsWith('/collections/') && path.split('/').length === 3) {
    routeCollection = path.split('/')[2];
  }

  const state = {
    category: routeCategory,
    collection: routeCollection,
    newArrivals: routeNewArrivals,
    size: params.get('size') || '',
    colour: params.get('colour') || '',
    maxPrice: params.get('maxPrice') || '',
    sort: params.get('sort') || 'newest',
    page: 1,
    limit: 12,
  };

  const titleMap = {
    dresses: 'Dresses & Gowns',
    tops: 'Tops & Silk Shirting',
    bottoms: 'Tailored Bottoms',
    outerwear: 'Cashmere & Outerwear',
    accessories: 'Accessories',
    clothing: 'Ready to Wear',
  };

  const headingEl = document.getElementById('catalog-heading');
  const subtitleEl = document.getElementById('catalog-subtitle');
  if (headingEl) {
    if (state.newArrivals === 'true') headingEl.textContent = 'New Arrivals';
    else if (state.collection) headingEl.textContent = state.collection.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    else if (state.category && titleMap[state.category]) headingEl.textContent = titleMap[state.category];
    else headingEl.textContent = 'Shop All Pieces';
  }

  const categorySelect = document.getElementById('filter-category');
  const sizeSelect = document.getElementById('filter-size');
  const colourSelect = document.getElementById('filter-colour');
  const priceSelect = document.getElementById('filter-price');
  const sortSelect = document.getElementById('catalog-sort');
  const countEl = document.getElementById('catalog-count');
  const chipsEl = document.getElementById('active-filter-chips');
  const loadMoreBtn = document.getElementById('catalog-load-more');

  if (categorySelect) categorySelect.value = state.category;
  if (sizeSelect) sizeSelect.value = state.size;
  if (colourSelect) colourSelect.value = state.colour;
  if (priceSelect) priceSelect.value = state.maxPrice;
  if (sortSelect) sortSelect.value = state.sort;

  function syncUrl() {
    const next = new URLSearchParams();
    if (state.category && !['/dresses', '/tops', '/bottoms', '/outerwear', '/accessories', '/clothing'].includes(path)) {
      next.set('category', state.category);
    }
    if (state.collection && !path.startsWith('/collections/')) next.set('collection', state.collection);
    if (state.size) next.set('size', state.size);
    if (state.colour) next.set('colour', state.colour);
    if (state.maxPrice) next.set('maxPrice', state.maxPrice);
    if (state.sort && state.sort !== 'newest') next.set('sort', state.sort);
    const qs = next.toString();
    history.replaceState(null, '', qs ? `${path}?${qs}` : path);
  }

  function renderChips() {
    if (!chipsEl) return;
    const chips = [];
    if (state.category) chips.push({ key: 'category', label: `Category: ${state.category}` });
    if (state.collection) chips.push({ key: 'collection', label: `Edit: ${state.collection}` });
    if (state.size) chips.push({ key: 'size', label: `Size: ${state.size}` });
    if (state.colour) chips.push({ key: 'colour', label: `Colour: ${state.colour}` });
    if (state.maxPrice) chips.push({ key: 'maxPrice', label: `Up to ${formatINR(state.maxPrice)}` });

    chipsEl.innerHTML = chips.length
      ? chips
          .map(
            (c) => `<button type="button" class="chip" data-clear-filter="${escapeHtml(c.key)}">${escapeHtml(c.label)} <span aria-hidden="true">✕</span></button>`
          )
          .join('') +
        `<button type="button" class="chip" id="clear-all-filters" style="border-color:var(--color-onyx);">Clear All</button>`
      : '';

    chipsEl.querySelectorAll('[data-clear-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-clear-filter');
        state[key] = '';
        state.page = 1;
        if (key === 'category' && categorySelect) categorySelect.value = '';
        if (key === 'size' && sizeSelect) sizeSelect.value = '';
        if (key === 'colour' && colourSelect) colourSelect.value = '';
        if (key === 'maxPrice' && priceSelect) priceSelect.value = '';
        loadCatalog(false);
      });
    });

    chipsEl.querySelector('#clear-all-filters')?.addEventListener('click', () => {
      state.category = '';
      state.collection = '';
      state.size = '';
      state.colour = '';
      state.maxPrice = '';
      state.page = 1;
      if (categorySelect) categorySelect.value = '';
      if (sizeSelect) sizeSelect.value = '';
      if (colourSelect) colourSelect.value = '';
      if (priceSelect) priceSelect.value = '';
      loadCatalog(false);
    });
  }

  async function loadCatalog(append = false) {
    syncUrl();
    renderChips();

    const qs = new URLSearchParams({
      page: String(state.page),
      limit: String(state.limit),
      sort: state.sort,
    });
    if (state.category) qs.set('category', state.category);
    if (state.collection) qs.set('collection', state.collection);
    if (state.newArrivals) qs.set('newArrivals', state.newArrivals);
    if (state.size) qs.set('size', state.size);
    if (state.colour) qs.set('colour', state.colour);
    if (state.maxPrice) qs.set('maxPrice', state.maxPrice);

    try {
      const data = await apiFetch(`/products?${qs.toString()}`);
      if (countEl) {
        countEl.textContent = `${data.pagination.total} piece${data.pagination.total === 1 ? '' : 's'}`;
      }
      if (subtitleEl && state.collection && data.items[0]?.collection?.subtitle) {
        subtitleEl.textContent = data.items[0].collection.subtitle;
      }

      if (!append) {
        grid.innerHTML = data.items.length
          ? data.items.map(renderProductCard).join('')
          : `<div class="empty-state" style="grid-column:1 / -1;"><h3>No Pieces Match These Filters</h3><p class="text-muted">Adjust your size, colour, or price criteria to view more of the VYBE collection.</p></div>`;
      } else {
        grid.insertAdjacentHTML('beforeend', data.items.map(renderProductCard).join(''));
      }

      bindProductCardEvents(grid);
      if (loadMoreBtn) {
        loadMoreBtn.hidden = !data.pagination.hasMore;
      }
    } catch (err) {
      grid.innerHTML = `<div class="alert alert--error" style="grid-column:1 / -1;">${escapeHtml(err.message)}</div>`;
    }
  }

  categorySelect?.addEventListener('change', () => {
    state.category = categorySelect.value;
    state.page = 1;
    loadCatalog(false);
  });
  sizeSelect?.addEventListener('change', () => {
    state.size = sizeSelect.value;
    state.page = 1;
    loadCatalog(false);
  });
  colourSelect?.addEventListener('change', () => {
    state.colour = colourSelect.value;
    state.page = 1;
    loadCatalog(false);
  });
  priceSelect?.addEventListener('change', () => {
    state.maxPrice = priceSelect.value;
    state.page = 1;
    loadCatalog(false);
  });
  sortSelect?.addEventListener('change', () => {
    state.sort = sortSelect.value;
    state.page = 1;
    loadCatalog(false);
  });
  loadMoreBtn?.addEventListener('click', () => {
    state.page += 1;
    loadCatalog(true);
  });

  await loadCatalog(false);
}

// Reference 1: Individual Product Detail Page
export async function initProductDetailPage() {
  const root = document.getElementById('pdp-root');
  if (!root) return;

  const pathParts = window.location.pathname.split('/').filter(Boolean);
  const querySlug = new URLSearchParams(window.location.search).get('slug');
  const slug = pathParts[0] === 'product' && pathParts[1] ? pathParts[1] : querySlug || 'noir-silk-column-gown';

  try {
    const { product, prevProduct, nextProduct, related } = await apiFetch(`/products/${encodeURIComponent(slug)}`);
    document.title = `${product.name} — VYBE`;

    const images = product.images || [];
    const variants = product.variants || [];
    const colours = [...new Map(variants.map((v) => [v.colour, v.colour_hex])).entries()];

    let selectedColour = colours[0]?.[0] || '';
    let selectedVariant = null;
    let quantity = 1;

    const getVariantsForColour = (col) => variants.filter((v) => v.colour === col);

    function renderPDP() {
      const colourVariants = getVariantsForColour(selectedColour);
      if (!selectedVariant || selectedVariant.colour !== selectedColour) {
        selectedVariant = colourVariants.find((v) => v.stock > 0) || colourVariants[0] || null;
      }

      const activePrice = selectedVariant?.effective_price || product.base_price;
      const hasSale = product.compare_at_price && product.compare_at_price > activePrice;
      const stock = selectedVariant?.stock ?? 0;

      // Match colour-specific image if available
      const colourMatchedImg = images.find(
        (im) => im.colour_tag && im.colour_tag.toLowerCase() === selectedColour.toLowerCase()
      );
      const initialImg = colourMatchedImg || images[0] || { url: '/assets/images/products/silk-gown-front.webp', alt_text: product.name };
      const wished = isWishlisted(product.id);

      root.innerHTML = `
        <nav class="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span aria-hidden="true">/</span>
          <a href="/${escapeHtml(product.category?.slug || 'shop')}">${escapeHtml(product.category?.name || 'Shop')}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">${escapeHtml(product.name)}</span>
        </nav>

        <div class="pdp-layout">
          <div class="pdp-gallery">
            <div class="pdp-thumbs" role="list">
              ${images
                .map(
                  (img, idx) => `
                  <button type="button" class="pdp-thumb ${img.url === initialImg.url ? 'is-active' : ''}" data-pdp-thumb="${escapeHtml(img.url)}" data-pdp-alt="${escapeHtml(img.alt_text || product.name)}" aria-label="View angle ${idx + 1}">
                    <img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.alt_text || product.name)}">
                  </button>
                `
                )
                .join('')}
            </div>
            <div class="pdp-main-media">
              <img id="pdp-main-img" src="${escapeHtml(initialImg.url)}" alt="${escapeHtml(initialImg.alt_text || product.name)}">
            </div>
          </div>

          <div class="pdp-info">
            <div class="pdp-nav-row">
              <a href="/${escapeHtml(product.category?.slug || 'shop')}">&larr; Back to ${escapeHtml(product.category?.name || 'Collection')}</a>
              <div style="display:flex; gap:1rem;">
                ${prevProduct ? `<a href="/product/${escapeHtml(prevProduct.slug)}">Prev</a>` : ''}
                ${nextProduct ? `<a href="/product/${escapeHtml(nextProduct.slug)}">Next</a>` : ''}
              </div>
            </div>

            <span class="eyebrow">${escapeHtml(product.collection?.name || product.category?.name || 'VYBE Atelier')}</span>
            <h1 class="pdp-title">${escapeHtml(product.name)}</h1>
            <p class="text-muted mt-2">${escapeHtml(product.subtitle)}</p>

            <div class="pdp-price">
              ${
                hasSale
                  ? `<span class="price--sale">${formatINR(activePrice)}</span> <span class="price--compare">${formatINR(product.compare_at_price)}</span>`
                  : `<span>${formatINR(activePrice)}</span>`
              }
              <span class="text-muted" style="font-size:0.78rem; font-weight:400;"> · Inclusive of all taxes</span>
            </div>

            <p class="mt-4" style="font-size:0.95rem; line-height:var(--leading-relaxed);">${escapeHtml(product.description)}</p>

            <div class="mt-5">
              <span class="form-label">Colour: <strong id="pdp-colour-label">${escapeHtml(selectedColour)}</strong></span>
              <div class="swatch-group">
                ${colours
                  .map(
                    ([col, hex]) => `
                    <button type="button" class="swatch-btn ${col === selectedColour ? 'is-active' : ''}" data-select-colour="${escapeHtml(col)}">
                      <span class="swatch-btn__dot" style="background-color:${escapeHtml(hex)};"></span>
                      <span>${escapeHtml(col)}</span>
                    </button>
                  `
                  )
                  .join('')}
              </div>
            </div>

            <div class="mt-5">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="form-label">Size: <strong id="pdp-size-label">${escapeHtml(selectedVariant?.size || 'Select')}</strong></span>
                <span id="pdp-stock-status" style="font-size:0.78rem;" class="${stock > 0 ? 'text-muted' : 'text-oxblood'}">
                  ${stock > 3 ? 'In stock · Ready to ship' : stock > 0 ? `Only ${stock} remaining` : 'Sold out in this size'}
                </span>
              </div>
              <div class="size-group">
                ${colourVariants
                  .map(
                    (v) => `
                    <button type="button" class="size-btn ${selectedVariant?.id === v.id ? 'is-active' : ''} ${v.stock <= 0 ? 'is-out' : ''}" data-select-variant="${escapeHtml(v.id)}" ${v.stock <= 0 ? 'aria-disabled="true"' : ''}>
                      ${escapeHtml(v.size)}
                    </button>
                  `
                  )
                  .join('')}
              </div>
            </div>

            <div style="display:flex; gap:var(--space-3); align-items:center; margin-top:var(--space-6);">
              <div class="qty-control" aria-label="Quantity selector">
                <button type="button" id="pdp-qty-dec" aria-label="Decrease quantity">−</button>
                <span id="pdp-qty-val">${quantity}</span>
                <button type="button" id="pdp-qty-inc" aria-label="Increase quantity">+</button>
              </div>
              <button type="button" class="btn btn--primary btn--full" id="pdp-add-bag" ${stock <= 0 ? 'disabled' : ''}>
                ${stock > 0 ? 'Add to Bag' : 'Out of Stock'}
              </button>
              <button type="button" class="wishlist-btn ${wished ? 'is-active' : ''}" id="pdp-wishlist-btn" style="min-width:44px; min-height:44px;" aria-label="Toggle wishlist">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="${wished ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6"><path d="M12 20.5s-7.5-4.7-9.2-9.4C1.5 7.4 4.2 4.5 7.6 4.5c2 0 3.6 1 4.4 2.4.8-1.4 2.4-2.4 4.4-2.4 3.4 0 6.1 2.9 4.8 6.6-1.7 4.7-9.2 9.4-9.2 9.4z"/></svg>
              </button>
            </div>

            <div class="accordion mt-6">
              <div class="accordion__item">
                <button type="button" class="accordion__trigger" data-accordion-trigger aria-expanded="true" aria-controls="acc-material">
                  <span>Material &amp; Craft</span><span data-accordion-icon>−</span>
                </button>
                <div id="acc-material" class="accordion__panel">${escapeHtml(product.material_info)}</div>
              </div>
              <div class="accordion__item">
                <button type="button" class="accordion__trigger" data-accordion-trigger aria-expanded="false" aria-controls="acc-fit">
                  <span>Fit &amp; Silhouette</span><span data-accordion-icon>+</span>
                </button>
                <div id="acc-fit" class="accordion__panel" hidden>${escapeHtml(product.fit_info)}</div>
              </div>
              <div class="accordion__item">
                <button type="button" class="accordion__trigger" data-accordion-trigger aria-expanded="false" aria-controls="acc-care">
                  <span>Garment Care</span><span data-accordion-icon>+</span>
                </button>
                <div id="acc-care" class="accordion__panel" hidden>${escapeHtml(product.care_info)}</div>
              </div>
              <div class="accordion__item">
                <button type="button" class="accordion__trigger" data-accordion-trigger aria-expanded="false" aria-controls="acc-delivery">
                  <span>Delivery &amp; Returns</span><span data-accordion-icon>+</span>
                </button>
                <div id="acc-delivery" class="accordion__panel" hidden>${escapeHtml(product.delivery_info)}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Client Reviews (stored in database) -->
        <section class="section section--bordered mt-6" aria-labelledby="reviews-heading">
          <div class="section-header">
            <div>
              <span class="eyebrow">Client Perspectives</span>
              <h2 id="reviews-heading" class="section-header__title">Reviews (${product.reviews?.length || 0})</h2>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:var(--space-5);">
            ${
              product.reviews?.length
                ? product.reviews
                    .map(
                      (r) => `
                    <article style="background:var(--bg-surface); border:1px solid var(--border-subtle); padding:var(--space-5);">
                      <div style="color:var(--color-gold-dark); font-size:0.85rem;">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
                      <h3 style="font-family:var(--font-display); font-size:1.35rem; margin-top:0.35rem;">${escapeHtml(r.title)}</h3>
                      <p class="text-muted mt-2" style="font-size:0.9rem;">${escapeHtml(r.body)}</p>
                      <p class="mt-3" style="font-size:0.75rem; text-transform:uppercase; letter-spacing:var(--tracking-wide);">${escapeHtml(r.author_name)}</p>
                    </article>
                  `
                    )
                    .join('')
                : `<p class="text-muted">No reviews yet</p>`
            }
          </div>
        </section>

        <!-- Related Products -->
        ${
          related.length
            ? `
            <section class="section section--bordered" aria-labelledby="related-heading">
              <div class="section-header">
                <div>
                  <span class="eyebrow">Curated Pairings</span>
                  <h2 id="related-heading" class="section-header__title">You May Also Consider</h2>
                </div>
                <a href="/${escapeHtml(product.category?.slug || 'shop')}" class="btn btn--ghost">View Collection</a>
              </div>
              <div class="product-grid" id="pdp-related-grid">
                ${related.map(renderProductCard).join('')}
              </div>
            </section>
          `
            : ''
        }
      `;

      initAccordions(root);
      bindProductCardEvents(root);

      // Thumbnail switching
      root.querySelectorAll('[data-pdp-thumb]').forEach((thumb) => {
        thumb.addEventListener('click', () => {
          const mainImg = document.getElementById('pdp-main-img');
          if (mainImg) {
            mainImg.src = thumb.getAttribute('data-pdp-thumb');
            mainImg.alt = thumb.getAttribute('data-pdp-alt');
          }
          root.querySelectorAll('.pdp-thumb').forEach((t) => t.classList.remove('is-active'));
          thumb.classList.add('is-active');
        });
      });

      // Colour switching
      root.querySelectorAll('[data-select-colour]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedColour = btn.getAttribute('data-select-colour');
          selectedVariant = null;
          quantity = 1;
          renderPDP();
        });
      });

      // Size switching
      root.querySelectorAll('[data-select-variant]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const vid = btn.getAttribute('data-select-variant');
          const target = variants.find((v) => v.id === vid);
          if (!target) return;
          if (target.stock <= 0) {
            showToast(`Size ${target.size} is currently sold out.`, 'error');
            return;
          }
          selectedVariant = target;
          quantity = 1;
          renderPDP();
        });
      });

      // Quantity controls
      document.getElementById('pdp-qty-dec')?.addEventListener('click', () => {
        if (quantity > 1) {
          quantity -= 1;
          document.getElementById('pdp-qty-val').textContent = String(quantity);
        }
      });
      document.getElementById('pdp-qty-inc')?.addEventListener('click', () => {
        const maxAllowed = Math.min(20, selectedVariant?.stock || 1);
        if (quantity < maxAllowed) {
          quantity += 1;
          document.getElementById('pdp-qty-val').textContent = String(quantity);
        } else {
          showToast(`Maximum available stock (${maxAllowed}) reached.`, 'error');
        }
      });

      // Add to Bag
      document.getElementById('pdp-add-bag')?.addEventListener('click', async () => {
        if (!selectedVariant || selectedVariant.stock <= 0) {
          showToast('Please select an in-stock size.', 'error');
          return;
        }
        await addToCartAndOpen(selectedVariant.id, quantity);
      });

      // Wishlist toggle
      document.getElementById('pdp-wishlist-btn')?.addEventListener('click', async () => {
        const nowActive = await toggleWishlist(product.id, selectedVariant?.id || null);
        const btn = document.getElementById('pdp-wishlist-btn');
        if (btn) {
          btn.classList.toggle('is-active', nowActive);
          const svg = btn.querySelector('svg');
          if (svg) svg.setAttribute('fill', nowActive ? 'currentColor' : 'none');
        }
      });
    }

    renderPDP();
  } catch (err) {
    root.innerHTML = `<div class="empty-state"><h2>Piece Not Found</h2><p class="text-muted">${escapeHtml(err.message)}</p><a href="/shop" class="btn btn--primary mt-4">Return to Shop</a></div>`;
  }
}

export async function initSearchPage() {
  const form = document.getElementById('search-page-form');
  const input = document.getElementById('search-page-input');
  const grid = document.getElementById('search-results-grid');
  const statusEl = document.getElementById('search-results-status');
  if (!form || !input || !grid) return;

  const q = new URLSearchParams(window.location.search).get('q') || '';
  input.value = q;

  async function runSearch(term) {
    const clean = term.trim();
    if (!clean) {
      statusEl.textContent = 'Enter a garment name, fabric (silk, cashmere, velvet), or category.';
      grid.innerHTML = '';
      return;
    }
    const data = await apiFetch(`/products?q=${encodeURIComponent(clean)}&limit=24`);
    if (!data.items.length) {
      statusEl.textContent = `0 pieces found for “${clean}”.`;
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1 / -1;">
          <h3>No Pieces Found</h3>
          <p class="text-muted">Try searching for “silk”, “cashmere”, “oxblood”, “blazer”, or explore all ready-to-wear.</p>
          <a href="/shop" class="btn btn--primary mt-4">Explore All Pieces</a>
        </div>
      `;
      return;
    }
    statusEl.textContent = `${data.pagination.total} piece${data.pagination.total === 1 ? '' : 's'} matching “${clean}”`;
    grid.innerHTML = data.items.map(renderProductCard).join('');
    bindProductCardEvents(grid);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = input.value.trim();
    history.replaceState(null, '', val ? `/search?q=${encodeURIComponent(val)}` : '/search');
    runSearch(val);
  });

  await runSearch(q);
}
