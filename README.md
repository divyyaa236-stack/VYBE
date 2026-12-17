# VYBE — Luxury Women's Fashion E-Commerce Platform

**Brand Tagline:** OWN THE MOMENT.

A full-stack luxury women's fashion storefront and atelier administration platform built strictly with **HTML5**, **CSS3**, **Vanilla JavaScript (ES6+)**, **Node.js**, **Express.js**, and **Supabase (PostgreSQL, Auth, Storage, RLS)**.

---

## Architecture & Tech Stack

- **Frontend:** Semantic HTML5, modular CSS3 (`tokens.css`, `global.css`, `components.css`, `pages.css`, `responsive.css`), and modular ES6+ Vanilla JavaScript (`frontend/js/*.js`). Zero frontend frameworks or TypeScript.
- **Backend:** Node.js + Express.js REST API (`backend/routes`, `controllers`, `services`, `middleware`, `config`), `helmet`, `cors`, `express-rate-limit`, `multer` (for Admin image uploads), and `dotenv`.
- **Database & Services:** Supabase PostgreSQL (21+ normalized tables with `NUMERIC(12,2)` INR pricing, UUID keys, constraints, indexes, RLS policies, and `create_order_atomic` RPC), Supabase Auth, and Supabase Storage (`vybe-media` bucket).
- **Development Fallback Mode:** When `SUPABASE_URL` is unconfigured/placeholder and `DEMO_FALLBACK=true`, the backend automatically runs against a local seeded JSON store (`backend/services/demoStoreService.js`) so every storefront, cart, checkout, customer account, and admin workflow can be verified immediately.

### Additional Dependency Justifications
- `helmet`: Configures HTTP security headers and Content Security Policy.
- `cors`: Restricts cross-origin API access to `FRONTEND_ORIGIN`.
- `express-rate-limit`: Protects auth, checkout, and public API routes from abuse.
- `multer`: Handles multipart image uploads from the protected Admin Studio.
- `sharp` (devDependency): Optimizes local editorial and lookbook assets into `.webp` + `.jpg` pairs.

---

## Quick Start (Local Preview)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start the server:**
   ```bash
   npm start
   ```
3. **Open in browser:**
   - Storefront: `http://localhost:3001`
   - Admin Studio: `http://localhost:3001/admin`
4. **Run automated acceptance tests:**
   ```bash
   npm test
   # or:
   npm run test:e2e
   ```

> **Checkout:** Requires a signed-in customer session. Orders are created with `pending` status and `pending` payment status — no payment is collected. A 30-minute stock reservation is held and auto-released if unpaid.

> **Local Demo Mode Credentials (only active when `SUPABASE_URL` is unconfigured):**
> - **Customer:** `ananya@vybe.luxury` / `VybeCustomer!2026`
> - **Admin:** `atelier-admin@vybe.luxury` / `VybeAdmin!2026`
> - **Sample Privilege Codes:** `MOMENT15` (15% off above ₹12,000), `ATELIER2500` (₹2,500 off above ₹18,000)

---

## Connecting Live Supabase & Payment Provider

1. Copy `.env.example` to `.env` and populate `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SECRET_KEY`.
2. Follow [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) to apply `database/migrations/001` through `006` in order, configure RLS, and upload images via `npm run upload:storage`.

---

## Documentation

- [REST API Reference](docs/API.md)
- [Supabase Setup & RLS Guide](docs/SUPABASE_SETUP.md)
- [Customer & Admin Workflows](docs/WORKFLOWS.md)
- [Image Asset Credits & Replaceability](frontend/assets/images/IMAGE_CREDITS.json)
