# Supabase Setup, RLS & Storage Guide

## 1. Create Supabase Project & Configure `.env`

1. Create a project in [Supabase](https://supabase.com).
2. Copy `.env.example` to `.env` in the project root:
   - `SUPABASE_URL`: Project URL (`https://<ref>.supabase.co`)
   - `SUPABASE_ANON_KEY`: Project anon/publishable key
   - `SUPABASE_SECRET_KEY`: Project server secret key (**keep strictly server-side; never expose in `frontend/`**)

## 2. Run SQL Schema, RLS, Atomic RPC & Seed

Execute the migration files in order inside the Supabase SQL Editor (or via `psql` / Supabase CLI):

1. `database/migrations/001_initial_schema.sql` — Creates all 22 normalized tables, UUID keys, `NUMERIC(12,2)` INR money fields, indexes, and the `on_auth_user_created` trigger.
2. `database/migrations/002_rls_policies.sql` — Enables Row Level Security on all tables, isolates customer profiles/carts/wishlists/addresses/orders, restricts public reads to published products, and enforces `public.is_admin()`.
3. `database/migrations/003_atomic_checkout_rpc.sql` — Installs the initial checkout RPC. Its execution privilege is restricted by migration 005.
4. `database/migrations/004_seed_demo_data.sql` — Seeds 5 categories, 4 collections, 14 demo products, variants, stock, 4 Shop the Look outfits, coupons, and reviews.
5. `database/migrations/005_restrict_checkout_rpc.sql` — Revokes public and authenticated execution of the privileged checkout RPC and grants it only to `service_role`.
6. `database/migrations/006_checkout_payment_hardening.sql` — Adds expiring stock reservations, guest-token ownership hashes, and service-role-only expiry RPC.

Apply each migration once, in order, only after reviewing the target project. Do not execute both the migration files and root SQL copies. Migration 006 adds expiring stock reservations and guest-token ownership hashes. The backend runs the unpaid-order expiry RPC once at startup and every minute thereafter.

## 3. Configure Supabase Storage (`vybe-media`)

Run the bundled upload script once `.env` is configured:
```bash
npm run upload:storage
```
This creates the public `vybe-media` bucket (if absent) and uploads all WebP editorial, lookbook, and product images.

## 4. Promote an Admin User

Sign up an account via `/register` or Supabase Auth Dashboard, then grant admin privileges in SQL:
```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE email = 'your-admin@vybe.luxury'
ON CONFLICT (user_id, role) DO NOTHING;
```
