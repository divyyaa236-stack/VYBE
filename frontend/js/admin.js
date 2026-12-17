// ==========================================================================
// VYBE — Protected Admin Studio Dashboard
// ==========================================================================
import { apiFetch, clearSession, escapeHtml, formatINR, getAccessToken, showToast } from './api.js';

export async function initAdminDashboard() {
  const root = document.getElementById('admin-root');
  if (!root) return;

  if (!getAccessToken()) {
    window.location.href = '/login?next=/admin';
    return;
  }

  let activeTab = 'overview';
  let overview = null;
  let products = [];
  let orders = [];
  let coupons = [];
  let taxonomy = { categories: [], collections: [] };
  let customers = [];

  async function loadAllAdminData() {
    const [ov, prodRes, ordRes, coupRes, taxRes, custRes] = await Promise.all([
      apiFetch('/admin/overview'),
      apiFetch('/admin/products'),
      apiFetch('/admin/orders'),
      apiFetch('/admin/coupons'),
      apiFetch('/admin/taxonomy'),
      apiFetch('/admin/customers'),
    ]);
    overview = ov;
    products = prodRes.items || [];
    orders = ordRes || [];
    coupons = coupRes || [];
    taxonomy = taxRes || { categories: [], collections: [] };
    customers = custRes || [];
  }

  function renderTabContent() {
    if (activeTab === 'overview') {
      return `
        <h1 style="font-size:var(--text-2xl); margin-bottom:var(--space-5);">Atelier Overview</h1>
        <div class="kpi-grid">
          <div class="kpi-card"><span class="eyebrow">Total Revenue</span><div class="kpi-card__value">${formatINR(overview.total_revenue)}</div></div>
          <div class="kpi-card"><span class="eyebrow">Total Orders</span><div class="kpi-card__value">${overview.total_orders}</div></div>
          <div class="kpi-card"><span class="eyebrow">Published Pieces</span><div class="kpi-card__value">${overview.published_products} / ${overview.total_products}</div></div>
          <div class="kpi-card"><span class="eyebrow">Registered Clients</span><div class="kpi-card__value">${overview.customer_count}</div></div>
        </div>
        <h2 style="font-size:var(--text-xl); margin-bottom:var(--space-3);">Low &amp; Out-of-Stock Variants (${overview.low_stock_count})</h2>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Product</th><th>SKU</th><th>Size</th><th>Colour</th><th>Stock</th></tr></thead>
            <tbody>
              ${overview.low_stock_variants
                .map(
                  (v) => `<tr><td>${escapeHtml(v.product_name)}</td><td>${escapeHtml(v.sku)}</td><td>${escapeHtml(v.size)}</td><td>${escapeHtml(v.colour)}</td><td><strong>${v.stock}</strong></td></tr>`
                )
                .join('') || '<tr><td colspan="5">All variants healthy.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    }

    if (activeTab === 'products') {
      return `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:var(--space-5);">
          <h1 style="font-size:var(--text-2xl);">Products, Variants &amp; Inventory</h1>
        </div>

        <details style="background:var(--bg-surface); border:1px solid var(--border-subtle); padding:var(--space-5); margin-bottom:var(--space-6);">
          <summary style="cursor:pointer; font-weight:500; text-transform:uppercase; font-size:0.8rem; letter-spacing:var(--tracking-editorial);">+ Add New Garment</summary>
          <form id="admin-create-product-form" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:var(--space-3); margin-top:var(--space-4);">
            <input name="name" class="form-input" placeholder="Product Name" required>
            <input name="subtitle" class="form-input" placeholder="Subtitle">
            <select name="category_id" class="form-select" required>
              ${taxonomy.categories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}
            </select>
            <select name="collection_id" class="form-select">
              <option value="">No Collection</option>
              ${taxonomy.collections.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}
            </select>
            <input name="base_price" type="number" min="0" step="1" class="form-input" placeholder="Base Price (INR)" required>
            <input name="sku" class="form-input" placeholder="Initial SKU (e.g. VYB-NEW-001)" required>
            <input name="size" class="form-input" placeholder="Size (XS/S/M/L)" value="S" required>
            <input name="colour" class="form-input" placeholder="Colour (e.g. Onyx)" value="Onyx" required>
            <input name="stock" type="number" min="0" class="form-input" placeholder="Initial Stock" value="5" required>
            <textarea name="description" class="form-textarea" placeholder="Editorial product description" style="grid-column:1 / -1;" required></textarea>
            <button type="submit" class="btn btn--primary">Create Product</button>
          </form>
        </details>

        <div class="data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Product</th><th>Category</th><th>Price (INR)</th><th>Status</th><th>Variants &amp; Stock</th><th>Actions</th></tr></thead>
            <tbody>
              ${products
                .map(
                  (p) => `
                  <tr>
                    <td>
                      <strong>${escapeHtml(p.name)}</strong>
                      <div class="text-muted" style="font-size:0.75rem;">/${escapeHtml(p.slug)}</div>
                    </td>
                    <td>${escapeHtml(p.category?.name || '')}</td>
                    <td>${formatINR(p.base_price)}</td>
                    <td>
                      <select class="form-select" style="min-height:34px; padding:0.2rem 0.5rem;" data-prod-status="${escapeHtml(p.id)}">
                        ${['published', 'draft', 'archived'].map((st) => `<option value="${st}" ${p.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                      </select>
                    </td>
                    <td>
                      ${p.variants
                        .map(
                          (v) => `
                          <div style="display:flex; align-items:center; gap:0.4rem; margin-bottom:0.35rem; font-size:0.78rem;">
                            <span>${escapeHtml(v.colour)} / ${escapeHtml(v.size)}</span>
                            <input type="number" min="0" value="${v.stock}" style="width:62px; padding:0.15rem 0.35rem; border:1px solid var(--border-subtle);" data-stock-input="${escapeHtml(v.id)}">
                            <button type="button" class="btn btn--secondary btn--sm" style="min-height:28px; padding:0.2rem 0.5rem;" data-save-stock="${escapeHtml(v.id)}">Save</button>
                          </div>
                        `
                        )
                        .join('')}
                    </td>
                    <td>
                      <div style="display:grid; gap:0.35rem;">
                        <form class="admin-upload-img-form" data-upload-prod="${escapeHtml(p.id)}" style="display:flex; gap:0.25rem; align-items:center;">
                          <input type="file" name="image" accept="image/*" style="max-width:150px; font-size:0.72rem;" required>
                          <button type="submit" class="btn btn--secondary btn--sm" style="min-height:28px; padding:0.2rem 0.5rem;">Upload</button>
                        </form>
                        <button type="button" class="btn btn--ghost" style="color:var(--color-oxblood); font-size:0.72rem; justify-self:start;" data-delete-prod="${escapeHtml(p.id)}">Delete</button>
                      </div>
                    </td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    if (activeTab === 'orders') {
      return `
        <h1 style="font-size:var(--text-2xl); margin-bottom:var(--space-5);">Client Orders (${orders.length})</h1>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Reference</th><th>Client</th><th>Total</th><th>Payment</th><th>Status &amp; Tracking</th></tr></thead>
            <tbody>
              ${orders
                .map(
                  (o) => `
                  <tr>
                    <td><strong>${escapeHtml(o.order_reference)}</strong><div class="text-muted" style="font-size:0.75rem;">${new Date(o.created_at).toLocaleDateString('en-IN')}</div></td>
                    <td>${escapeHtml(o.customer_name)}<div class="text-muted" style="font-size:0.75rem;">${escapeHtml(o.customer_email)}</div></td>
                    <td>${formatINR(o.total_amount)}</td>
                    <td>${escapeHtml(o.payment_status)}</td>
                    <td>
                      <div style="display:flex; gap:0.4rem; flex-wrap:wrap; align-items:center;">
                        <select class="form-select" style="max-width:140px; min-height:34px;" data-order-status="${escapeHtml(o.id)}">
                          ${['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                        </select>
                        <input class="form-input" style="max-width:150px; min-height:34px;" placeholder="Tracking #" value="${escapeHtml(o.tracking_number || '')}" data-order-track="${escapeHtml(o.id)}">
                        <button type="button" class="btn btn--primary btn--sm" data-save-order="${escapeHtml(o.id)}">Update</button>
                      </div>
                    </td>
                  </tr>
                `
                )
                .join('') || '<tr><td colspan="5">No orders placed yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    }

    if (activeTab === 'taxonomy') {
      return `
        <h1 style="font-size:var(--text-2xl); margin-bottom:var(--space-5);">Categories, Collections &amp; Coupons</h1>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:var(--space-5);">
          <div style="background:var(--bg-surface); border:1px solid var(--border-subtle); padding:var(--space-5);">
            <h2 style="font-size:var(--text-xl); margin-bottom:var(--space-3);">Categories (${taxonomy.categories.length})</h2>
            <ul class="mb-4">${taxonomy.categories.map((c) => `<li>${escapeHtml(c.name)} <span class="text-muted">/${escapeHtml(c.slug)}</span></li>`).join('')}</ul>
            <form id="admin-cat-form" style="display:grid; gap:0.5rem;">
              <input name="name" class="form-input" placeholder="New Category Name" required>
              <button type="submit" class="btn btn--secondary btn--sm">Add Category</button>
            </form>
          </div>
          <div style="background:var(--bg-surface); border:1px solid var(--border-subtle); padding:var(--space-5);">
            <h2 style="font-size:var(--text-xl); margin-bottom:var(--space-3);">Coupons (${coupons.length})</h2>
            <ul class="mb-4">${coupons.map((c) => `<li><strong>${escapeHtml(c.code)}</strong> — ${escapeHtml(c.description)}</li>`).join('')}</ul>
            <form id="admin-coupon-form" style="display:grid; gap:0.5rem;">
              <input name="code" class="form-input" placeholder="Code (e.g. VYBE10)" required>
              <select name="discount_type" class="form-select"><option value="percentage">Percentage</option><option value="fixed">Fixed INR</option></select>
              <input name="discount_value" type="number" min="1" class="form-input" placeholder="Value" required>
              <input name="min_order_amount" type="number" min="0" class="form-input" placeholder="Min Order INR" value="10000">
              <button type="submit" class="btn btn--secondary btn--sm">Create Coupon</button>
            </form>
          </div>
        </div>
      `;
    }

    return `
      <h1 style="font-size:var(--text-2xl); margin-bottom:var(--space-5);">Client Directory (${customers.length})</h1>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Preferred Size</th></tr></thead>
          <tbody>
            ${customers
              .map(
                (c) => `<tr><td>${escapeHtml(c.full_name || '—')}</td><td>${escapeHtml(c.email)}</td><td>${escapeHtml(c.phone || '—')}</td><td>${escapeHtml(c.preferred_size || '—')}</td></tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderShell() {
    root.innerHTML = `
      <div class="admin-shell">
        <aside class="admin-sidebar">
          <div style="font-family:var(--font-display); font-size:1.45rem; letter-spacing:0.18em; margin-bottom:var(--space-5);">VYBE ADMIN</div>
          <button type="button" class="admin-sidebar__btn ${activeTab === 'overview' ? 'is-active' : ''}" data-admin-tab="overview">Overview</button>
          <button type="button" class="admin-sidebar__btn ${activeTab === 'products' ? 'is-active' : ''}" data-admin-tab="products">Products &amp; Stock</button>
          <button type="button" class="admin-sidebar__btn ${activeTab === 'orders' ? 'is-active' : ''}" data-admin-tab="orders">Orders</button>
          <button type="button" class="admin-sidebar__btn ${activeTab === 'taxonomy' ? 'is-active' : ''}" data-admin-tab="taxonomy">Categories &amp; Coupons</button>
          <button type="button" class="admin-sidebar__btn ${activeTab === 'customers' ? 'is-active' : ''}" data-admin-tab="customers">Clients</button>
          <a href="/" class="admin-sidebar__btn" style="margin-top:var(--space-5);">View Storefront &rarr;</a>
          <button type="button" class="admin-sidebar__btn" id="admin-logout-btn">Sign Out</button>
        </aside>
        <div class="admin-main">
          ${renderTabContent()}
        </div>
      </div>
    `;

    root.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-admin-tab');
        renderShell();
      });
    });

    document.getElementById('admin-logout-btn')?.addEventListener('click', () => {
      clearSession();
      window.location.href = '/login';
    });

    document.getElementById('admin-create-product-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      try {
        await apiFetch('/admin/products', {
          method: 'POST',
          body: JSON.stringify({
            name: f.name.value.trim(),
            subtitle: f.subtitle.value.trim(),
            category_id: f.category_id.value,
            collection_id: f.collection_id.value || null,
            base_price: Number(f.base_price.value),
            description: f.description.value.trim(),
            image_url: '/assets/images/products/silk-gown-front.webp',
            initial_variant: {
              sku: f.sku.value.trim(),
              size: f.size.value.trim(),
              colour: f.colour.value.trim(),
              stock: Number(f.stock.value),
            },
          }),
        });
        showToast('Product created.');
        await loadAllAdminData();
        renderShell();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    root.querySelectorAll('[data-prod-status]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        try {
          await apiFetch(`/admin/products/${sel.getAttribute('data-prod-status')}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: sel.value }),
          });
          showToast('Product status updated.');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    root.querySelectorAll('[data-save-stock]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const vid = btn.getAttribute('data-save-stock');
        const qty = Number(root.querySelector(`[data-stock-input="${vid}"]`)?.value);
        try {
          await apiFetch(`/admin/inventory/${vid}`, {
            method: 'PATCH',
            body: JSON.stringify({ quantity: qty }),
          });
          showToast('Inventory updated.');
          await loadAllAdminData();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    root.querySelectorAll('[data-delete-prod]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await apiFetch(`/admin/products/${btn.getAttribute('data-delete-prod')}`, { method: 'DELETE' });
          showToast('Product deleted.');
          await loadAllAdminData();
          renderShell();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    root.querySelectorAll('.admin-upload-img-form').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const pid = form.getAttribute('data-upload-prod');
        const fd = new FormData(form);
        try {
          await apiFetch(`/admin/products/${pid}/images`, { method: 'POST', body: fd });
          showToast('Image uploaded.');
          await loadAllAdminData();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    root.querySelectorAll('[data-save-order]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const oid = btn.getAttribute('data-save-order');
        const status = root.querySelector(`[data-order-status="${oid}"]`)?.value;
        const tracking_number = root.querySelector(`[data-order-track="${oid}"]`)?.value;
        try {
          await apiFetch(`/admin/orders/${oid}`, {
            method: 'PATCH',
            body: JSON.stringify({ status, tracking_number }),
          });
          showToast('Order updated.');
          await loadAllAdminData();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    document.getElementById('admin-cat-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiFetch('/admin/categories', { method: 'POST', body: JSON.stringify({ name: e.target.name.value.trim() }) });
        showToast('Category added.');
        await loadAllAdminData();
        renderShell();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('admin-coupon-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      try {
        await apiFetch('/admin/coupons', {
          method: 'POST',
          body: JSON.stringify({
            code: f.code.value.trim(),
            discount_type: f.discount_type.value,
            discount_value: Number(f.discount_value.value),
            min_order_amount: Number(f.min_order_amount.value),
          }),
        });
        showToast('Coupon created.');
        await loadAllAdminData();
        renderShell();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  try {
    await loadAllAdminData();
    renderShell();
  } catch (err) {
    root.innerHTML = `
      <div class="container section">
        <div class="empty-state">
          <h1>Access Restricted</h1>
          <p class="text-muted">${escapeHtml(err.message)}</p>
          <a href="/login?next=/admin" class="btn btn--primary mt-4">Sign In as Administrator</a>
        </div>
      </div>
    `;
  }
}
