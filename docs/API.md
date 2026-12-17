# VYBE — REST API Reference

Base URL: `/api/v1`
Response envelope: `{ "ok": true, "data": ... }` or `{ "ok": false, "error": { "code": "...", "message": "..." } }`.

## Public Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | None | Health check & active data mode (`supabase` or `demo_fallback`) |
| `GET` | `/config` | None | Safe public storefront config (INR currency, shipping threshold, payment mode) |
| `GET` | `/categories` | None | List all categories |
| `GET` | `/collections` | None | List curated collections |
| `GET` | `/products` | None | Filter/sort/search published products (`category`, `collection`, `size`, `colour`, `maxPrice`, `newArrivals`, `q`, `sort`, `page`, `limit`) |
| `GET` | `/products/:slugOrId` | None | Product detail, variants, stock, reviews, prev/next & related products |
| `GET` | `/looks` | None | Published Shop the Look outfits with linked products and default variants |
| `POST` | `/newsletter` | None | Subscribe email (`{ email, source }`) |
| `POST` | `/products/:productId/reviews` | Bearer | Submit product review (`{ rating, title, body }`) |

## Authentication

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | None | Register customer + merge guest cart/wishlist |
| `POST` | `/auth/login` | None | Authenticate & return JWT access token + role |
| `POST` | `/auth/recover` | None | Send password recovery email/link |
| `POST` | `/auth/update-password` | Bearer / Reset Token | Update password |
| `GET` | `/auth/session` | Optional Bearer | Inspect current verified session |

## Shopping Bag & Wishlist

- Guest carts use `x-vybe-guest-token` header; authenticated carts bind to `user_id`.
- `GET /cart`, `POST /cart/items` (`{ variant_id, quantity }`), `POST /cart/looks` (`{ items: [{ variant_id, quantity }] }`), `PATCH /cart/items/:itemId`, `DELETE /cart/items/:itemId`.
- `GET /wishlist`, `POST /wishlist/items` (`{ product_id, variant_id }`), `DELETE /wishlist/items/:productId`, `POST /wishlist/merge` (all require Bearer).

## Account, Checkout & Orders

- `GET/PATCH /account/profile`, `GET/POST /account/addresses`, `PATCH/DELETE /account/addresses/:addressId` (all require Bearer).
- `POST /orders/checkout/preview` (`{ coupon_code }`) — server-side subtotal, discount & shipping calculation.
- `POST /orders` — validates customer identity/contact & address, creates a pending order with a 30-minute stock reservation, and returns `order` + payment configuration. Unpaid orders are not marked confirmed.
- `GET /orders` (Bearer) — returns only the authenticated customer's orders.
- `GET /orders/:orderReference` — verifies customer ownership or matching guest order email.


## Protected Admin Endpoints (`requireAuth` + `requireAdmin`)

All `/admin/*` endpoints return `401` if unauthenticated and `403` if `user_roles.role !== 'admin'`.

- `GET /admin/overview`
- `GET/POST /admin/products`, `PATCH/DELETE /admin/products/:productId`
- `POST /admin/products/:productId/variants`, `PATCH /admin/inventory/:variantId`
- `POST /admin/products/:productId/images` (multipart `image`), `PATCH /admin/products/:productId/images/reorder`
- `GET /admin/orders`, `PATCH /admin/orders/:orderId` (updates status + writes `order_status_audit`)
- `GET/POST /admin/coupons`, `GET /admin/taxonomy`, `POST /admin/categories`, `POST /admin/collections`, `GET /admin/customers`
