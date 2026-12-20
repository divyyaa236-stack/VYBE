# VYBE — Luxury Women's Fashion E-Commerce Platform

**Brand Tagline:** OWN THE MOMENT.

VYBE is a full-stack luxury women's fashion e-commerce platform featuring a customer storefront and an atelier administration dashboard. It is built using HTML, CSS, JavaScript, Node.js, Express.js, and Supabase.

## Architecture & Technology Stack

- **Frontend:** Semantic HTML, modular CSS (`tokens.css`, `global.css`, `components.css`, `pages.css`, `responsive.css`), and modular JavaScript (ES6+). No frontend frameworks or TypeScript.
- **Backend:** Node.js and Express.js REST APIs, organized into routes, controllers, services, middleware, and configuration modules.
- **Backend Security:** Helmet, CORS, express-rate-limit, and environment-based configuration using dotenv.
- **Database & Services:** Supabase PostgreSQL, Supabase Auth, and Supabase Storage (`vybe-media`).
- **Database Design:** 21+ normalized tables, UUID identifiers, INR pricing, constraints, indexes, Row Level Security (RLS), and an atomic checkout database function.
- **Image Processing:** Multer for admin image uploads and Sharp for image optimization.
- **Development Demo Mode:** An optional local seeded JSON store allows the application to run without a connected Supabase project when `DEMO_FALLBACK=true`.

## Key Features

- Luxury fashion storefront and product catalogue.
- Product details, variants, image galleries, and collections.
- Shopping cart and checkout workflow.
- Customer registration, authentication, and account management.
- Wishlist and customer address management.
- Order creation with pending payment status.
- Coupon and discount functionality.
- Shop the Look and editorial lookbook experiences.
- Atelier administration dashboard.
- Product and image management.
- Responsive layouts for desktop, tablet, and mobile.

## Quick Start — Local Demo

### 1. Install dependencies

```bash
npm install
```

### 2. Configure the environment

Create your local environment file:

```bash
cp .env.example .env
```

For local demo mode, keep Supabase credentials unconfigured or set to the provided placeholders, and set:

```env
DEMO_FALLBACK=true
```

### 3. Start the application

```bash
npm start
```

### 4. Open the application

- **Storefront:** http://localhost:3001
- **Admin Studio:** http://localhost:3001/admin

### 5. Run automated tests

```bash
npm test
```

Or:

```bash
npm run test:e2e
```

## Local Demo Credentials

The following accounts are intended exclusively for local demo mode:

| Role | Email | Password |
|---|---|---|
| Customer | ananya@vybe.luxury | VybeCustomer!2026 |
| Admin | atelier-admin@vybe.luxury | VybeAdmin!2026 |

**Sample coupons:**
- `MOMENT15` — 15% discount above ₹12,000.
- `ATELIER2500` — ₹2,500 discount above ₹18,000.

Do not use these demo credentials for a public or production deployment.

## Checkout & Payment Scope

Checkout requires a signed-in customer. Orders are created with `pending` order status and `pending` payment status.

**Payment gateway integration is not included in this project.** No real payment is collected or processed.

## Supabase Configuration

To connect the application to a Supabase project:

1. Copy `.env.example` to `.env`.
2. Configure the Supabase project URL, publishable/anonymous key, and server-side secret key.
3. Follow the database setup guide.
4. Apply the database migrations in the documented order.
5. Configure the required RLS policies and Storage bucket.
6. Upload the project image assets using the documented storage command.

Never commit `.env` files or expose server-side secret keys in frontend code.

## Documentation

- [REST API Reference](docs/API.md)
- [Supabase Setup & RLS Guide](docs/SUPABASE_SETUP.md)
- [Customer & Admin Workflows](docs/WORKFLOWS.md)
- [Image Asset Credits & Replaceability](frontend/assets/images/IMAGE_CREDITS.json)

---

**VYBE — OWN THE MOMENT.**