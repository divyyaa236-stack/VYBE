# VYBE — Customer & Admin Workflows

## Customer Shopping Journey

1. **Discovery & Filtering:** Visitors land on `/` (`OWN THE MOMENT.`), browse New Arrivals, Featured Collections, or navigate `/dresses`, `/tops`, `/bottoms`, `/outerwear`, `/accessories`, and `/collections/:slug`. Multi-facet filters (category, size, colour, max price) and sorting sync to URL query parameters.
2. **Product Detail Page (Reference 1):** `/product/:slug` renders a 60:40 split with clickable image thumbnails, prev/next garment navigation, colour swatches (updating matching variant images), stock-validated size buttons, quantity limits, expandable Material/Fit/Care/Delivery accordions, stored reviews, and related pieces.
3. **Interactive Model Showcase & Shop the Look (References 2 & 3):** `/shop-the-look` (and the homepage preview) lets shoppers switch between 4 full-body styled models, customize sizes for each included garment, open individual PDPs, and click **Add Complete Look to Bag**—which validates stock across all items before adding separate cart lines.
4. **Search, Wishlist & Bag:** Debounced live search in the header overlay + `/search` page; persistent wishlist with move-to-bag and automatic guest-to-user merge on login; slide-out cart drawer + `/cart` page.
5. **Checkout & Account:** `/checkout` allows saved address selection, privilege code preview (`MOMENT15`, `ATELIER2500`), server-recalculated totals, atomic stock reservation, and order confirmation at `/order-confirmation`. Signed-in clients manage profiles/addresses at `/account` and track orders at `/orders`.

## Admin Studio Workflow (`/admin`)

1. Sign in with an account holding `role = 'admin'` in `user_roles`.
2. **Overview:** Monitor total revenue (INR), order volume, published products, client count, and low/out-of-stock variant alerts.
3. **Products & Inventory:** Create new garments, toggle `published`/`draft`/`archived` status, adjust variant stock quantities (non-negative enforced), upload product images, or remove items.
4. **Orders:** Update order fulfillment statuses (`pending`, `confirmed`, `processing`, `shipped`, `delivered`, `cancelled`) and tracking numbers with automatic audit logging.
5. **Categories & Coupons:** Add new categories and promotional rules.
