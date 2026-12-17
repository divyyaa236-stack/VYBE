// ==========================================================================
// VYBE — Reference 2 (Interactive Model Showcase) & Reference 3 (Shop the Look)
// ==========================================================================
import { apiFetch, escapeHtml, formatINR, showToast } from './api.js';
import { addCompleteLook } from './cart.js';

export async function initShopTheLook(mountId = 'shop-the-look-mount') {
  const mount = document.getElementById(mountId);
  if (!mount) return;

  try {
    const looks = await apiFetch('/looks');
    if (!looks.length) {
      mount.innerHTML = `<div class="empty-state"><h3>Looks Coming Soon</h3></div>`;
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const requestedSlug = params.get('look');
    let activeIndex = Math.max(
      0,
      looks.findIndex((l) => l.slug === requestedSlug)
    );
    if (activeIndex === -1) activeIndex = 0;

    // Store per-look item selected variant IDs
    const selectedVariantMap = new Map();
    for (const look of looks) {
      for (const item of look.items) {
        const defaultVar =
          item.product.variants.find((v) => v.id === item.default_variant_id && v.stock > 0) ||
          item.product.variants.find((v) => v.stock > 0) ||
          item.product.variants[0];
        if (defaultVar) {
          selectedVariantMap.set(`${look.id}:${item.product_id}`, defaultVar.id);
        }
      }
    }

    function renderLookUI() {
      const activeLook = looks[activeIndex];
      const lookTotal = activeLook.items.reduce((sum, item) => {
        const chosenId = selectedVariantMap.get(`${activeLook.id}:${item.product_id}`);
        const chosenVar = item.product.variants.find((v) => v.id === chosenId);
        return sum + Number(chosenVar?.effective_price || item.product.base_price);
      }, 0);

      mount.innerHTML = `
        <div class="look-showcase">
          <!-- Interactive Model Showcase Stage -->
          <div class="look-stage">
            <div class="look-stage__frame">
              <img class="look-stage__img" id="look-stage-img" src="${escapeHtml(activeLook.hero_image_url)}" alt="${escapeHtml(activeLook.name)} — ${escapeHtml(activeLook.model_name)}">
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:var(--space-3);">
              <span class="eyebrow">Model: ${escapeHtml(activeLook.model_name)} · Look ${activeIndex + 1} of ${looks.length}</span>
              <div style="display:flex; gap:0.5rem;">
                <button type="button" class="btn btn--secondary btn--sm" id="look-prev-btn" aria-label="Previous look">&larr; Prev</button>
                <button type="button" class="btn btn--secondary btn--sm" id="look-next-btn" aria-label="Next look">Next &rarr;</button>
              </div>
            </div>
            <div class="look-selector-strip" role="tablist" aria-label="Select styled look">
              ${looks
                .map(
                  (look, idx) => `
                  <button type="button" role="tab" aria-selected="${idx === activeIndex ? 'true' : 'false'}" class="look-thumb ${idx === activeIndex ? 'is-active' : ''}" data-look-index="${idx}">
                    <img class="look-thumb__img" src="${escapeHtml(look.hero_image_url)}" alt="${escapeHtml(look.name)}" loading="lazy">
                    <span class="look-thumb__label">0${idx + 1} · ${escapeHtml(look.model_name)}</span>
                  </button>
                `
                )
                .join('')}
            </div>
          </div>

          <!-- Shop the Look Side Panel -->
          <div class="look-panel" aria-live="polite">
            <span class="eyebrow eyebrow--oxblood">${escapeHtml(activeLook.subtitle)}</span>
            <h2 style="font-size:clamp(1.75rem, 2.8vw, 2.4rem); margin-top:0.35rem;">${escapeHtml(activeLook.name)}</h2>
            <p class="text-muted mt-3" style="font-size:0.95rem;">${escapeHtml(activeLook.description)}</p>

            <div class="look-panel__items">
              ${activeLook.items
                .map((item) => {
                  const p = item.product;
                  const img = p.images?.[0]?.url || '';
                  const chosenId = selectedVariantMap.get(`${activeLook.id}:${p.id}`);
                  return `
                    <div class="look-item-row">
                      <a href="/product/${escapeHtml(p.slug)}">
                        <img class="look-item-row__img" src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}">
                      </a>
                      <div>
                        <div style="display:flex; justify-content:space-between; gap:0.5rem; align-items:flex-start;">
                          <a href="/product/${escapeHtml(p.slug)}" style="font-family:var(--font-display); font-size:1.2rem;">
                            ${escapeHtml(p.name)}
                          </a>
                          <span style="font-weight:500; font-size:0.9rem;">${formatINR(p.base_price)}</span>
                        </div>
                        <p class="text-muted" style="font-size:0.78rem; margin-top:0.2rem;">${escapeHtml(item.styling_note)}</p>
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; margin-top:0.6rem; flex-wrap:wrap;">
                          <select class="form-select" style="max-width:210px; min-height:38px; padding:0.35rem 0.65rem;" data-look-variant="${escapeHtml(activeLook.id)}:${escapeHtml(p.id)}" aria-label="Select size for ${escapeHtml(p.name)}">
                            ${p.variants
                              .map(
                                (v) => `
                                <option value="${escapeHtml(v.id)}" ${v.id === chosenId ? 'selected' : ''} ${v.stock <= 0 ? 'disabled' : ''}>
                                  ${escapeHtml(v.colour)} / ${escapeHtml(v.size)} ${v.stock <= 0 ? '(Sold Out)' : ''}
                                </option>
                              `
                              )
                              .join('')}
                          </select>
                          <a href="/product/${escapeHtml(p.slug)}" class="btn btn--ghost" style="font-size:0.7rem;">View Piece</a>
                        </div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>

            <div class="summary-row summary-row--total" style="border-top:none; margin-top:var(--space-4);">
              <span>Complete Look (${activeLook.items.length} Pieces)</span>
              <span>${formatINR(lookTotal)}</span>
            </div>

            <button type="button" class="btn btn--primary btn--full mt-4" id="add-complete-look-btn">
              Add Complete Look to Bag
            </button>
          </div>
        </div>
      `;

      mount.querySelectorAll('[data-look-index]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeIndex = Number(btn.getAttribute('data-look-index'));
          renderLookUI();
        });
      });

      document.getElementById('look-prev-btn')?.addEventListener('click', () => {
        activeIndex = (activeIndex - 1 + looks.length) % looks.length;
        renderLookUI();
      });

      document.getElementById('look-next-btn')?.addEventListener('click', () => {
        activeIndex = (activeIndex + 1) % looks.length;
        renderLookUI();
      });

      mount.querySelectorAll('[data-look-variant]').forEach((sel) => {
        sel.addEventListener('change', () => {
          selectedVariantMap.set(sel.getAttribute('data-look-variant'), sel.value);
          renderLookUI();
        });
      });

      document.getElementById('add-complete-look-btn')?.addEventListener('click', async () => {
        const payloadItems = [];
        for (const item of activeLook.items) {
          const variantId = selectedVariantMap.get(`${activeLook.id}:${item.product_id}`);
          const variant = item.product.variants.find((v) => v.id === variantId);
          if (!variant || variant.stock <= 0) {
            showToast(`Please select an in-stock size for ${item.product.name}.`, 'error');
            return;
          }
          payloadItems.push({ variant_id: variant.id, quantity: 1 });
        }
        await addCompleteLook(payloadItems);
      });
    }

    renderLookUI();
  } catch (err) {
    mount.innerHTML = `<div class="alert alert--error">${escapeHtml(err.message)}</div>`;
  }
}
