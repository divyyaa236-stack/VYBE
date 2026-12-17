import express from 'express';
import path from 'path';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './config/env.js';
import { optionalAuth } from './middleware/auth.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

import publicRoutes from './routes/publicRoutes.js';
import authRoutes from './routes/authRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import accountRoutes from './routes/accountRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { expireUnpaidOrders } from './services/orderExpiryService.js';
import { inspectSupabaseDatabase } from './services/supabaseHealth.js';

const ORDER_EXPIRY_INTERVAL_MS = 60_000;

function startOrderExpiryWorker() {
  const expire = () => {
    expireUnpaidOrders().catch((error) => {
      console.error('[VYBE] Unable to expire unpaid order reservations:', error.message);
    });
  };
  expire();
  const timer = setInterval(expire, ORDER_EXPIRY_INTERVAL_MS);
  timer.unref();
}

export function createApp() {
  const app = express();
  const frontendDir = path.join(env.rootDir, 'frontend');

  // Security headers
  // upgradeInsecureRequests is disabled because the server runs on plain HTTP
  // over the local network. Leaving it on makes phone browsers rewrite asset
  // URLs to https://, which the server cannot serve, so CSS and images fail.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", env.supabaseUrl].filter(Boolean),
          upgradeInsecureRequests: null,
        },
      },
    })
  );

  // CORS configured for actual frontend origin
  app.use(
    cors({
      origin: env.frontendOrigin,
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'x-vybe-guest-token'],
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Minimal safe request logger (never logs Authorization headers or payloads)
  app.use((req, _res, next) => {
    if (req.path.startsWith('/api/')) {
      console.log(`[VYBE] ${req.method} ${req.path}`);
    }
    next();
  });

  // Health Check
  app.get('/api/v1/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'vybe-api',
      mode: env.isSupabaseConfigured ? 'supabase' : 'demo_fallback',
      timestamp: new Date().toISOString(),
    });
  });

  // Apply rate limiting and optional auth parsing to API routes
  app.use('/api/v1', apiRateLimiter, optionalAuth);

  app.use('/api/v1', publicRoutes);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/cart', cartRoutes);
  app.use('/api/v1/wishlist', wishlistRoutes);
  app.use('/api/v1/account', accountRoutes);
  app.use('/api/v1/orders', orderRoutes);
  app.use('/api/v1/admin', adminRoutes);

  app.use('/api', notFoundHandler);

  // Static Frontend Assets
  app.use('/css', express.static(path.join(frontendDir, 'css')));
  app.use('/js', express.static(path.join(frontendDir, 'js')));
  app.use('/assets', express.static(path.join(frontendDir, 'assets')));
  app.use('/pages', express.static(path.join(frontendDir, 'pages')));

  // Clean Customer & Admin Page Routes
  const sendPage = (relPath) => (_req, res) => {
    res.sendFile(path.join(frontendDir, relPath));
  };

  app.get('/', sendPage('index.html'));
  app.get(['/shop', '/new-arrivals', '/clothing', '/dresses', '/tops', '/bottoms', '/outerwear', '/accessories'], sendPage('pages/shop.html'));
  app.get(['/collections', '/collections/:slug'], sendPage('pages/collection.html'));
  app.get(['/product', '/product/:slug'], sendPage('pages/product.html'));
  app.get('/shop-the-look', sendPage('pages/shop-the-look.html'));
  app.get('/search', sendPage('pages/search.html'));
  app.get('/wishlist', sendPage('pages/wishlist.html'));
  app.get('/cart', sendPage('pages/cart.html'));
  app.get('/checkout', sendPage('pages/checkout.html'));
  app.get('/order-confirmation', sendPage('pages/order-confirmation.html'));
  app.get('/login', sendPage('pages/login.html'));
  app.get('/register', sendPage('pages/register.html'));
  app.get('/reset-password', sendPage('pages/reset-password.html'));
  app.get(['/account', '/account/addresses'], sendPage('pages/account.html'));
  app.get(['/orders', '/orders/:orderReference'], sendPage('pages/orders.html'));
  app.get('/about', sendPage('pages/about.html'));
  app.get('/contact', sendPage('pages/contact.html'));
  app.get('/faq', sendPage('pages/faq.html'));
  app.get('/shipping-policy', sendPage('pages/shipping-policy.html'));
  app.get('/returns-policy', sendPage('pages/returns-policy.html'));
  app.get('/privacy-policy', sendPage('pages/privacy-policy.html'));
  app.get('/terms', sendPage('pages/terms.html'));
  app.get('/admin', sendPage('pages/admin/index.html'));

  // Custom 404 for unknown pages
  app.use((_req, res) => {
    res.status(404).sendFile(path.join(frontendDir, 'pages/404.html'));
  });

  app.use(errorHandler);
  return app;
}

async function startServer() {
  if (env.supabaseConfigurationIssues.length) {
    throw new Error(env.supabaseConfigurationIssues.join(' '));
  }
  if (env.supabaseHasConfiguration && !env.isSupabaseConfigured) {
    throw new Error('Supabase configuration is incomplete. Set the project URL, public key, and backend service key.');
  }

  if (env.isSupabaseConfigured) {
    const inspection = await inspectSupabaseDatabase({ includeSchema: false });
    if (!inspection.connected) {
      const missing = (inspection.tables || [])
        .filter((table) => !table.exists)
        .map((table) => table.table);
      const missingList = missing.length ? missing.join(', ') : 'no readable tables';
      throw new Error(
        `Supabase is configured but the required tables are missing: ${missingList}. ` +
        'The SQL setup has not been applied. Apply database/migrations/001 through 006 (schema.sql, rls.sql, functions.sql, and seed.sql) before starting. Refusing demo fallback.'
      );
    }
    startOrderExpiryWorker();
  } else if (!env.isDemoFallbackEnabled) {
    throw new Error('Supabase credentials are missing and local demo fallback is disabled.');
  }

  const app = createApp();
  app.listen(env.port, () => {
    const mode = env.isSupabaseConfigured ? 'Supabase PostgreSQL (connection verified)' : 'Local Demo Store Fallback';
    console.log(`\n  VYBE Luxury Fashion Platform running at http://localhost:${env.port}`);
    console.log(`  Data Mode: ${mode}\n`);
  });
}

if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  startServer().catch((error) => {
    const message = env.supabaseConfigurationIssues.length
      ? env.supabaseConfigurationIssues.join(' ')
      : env.isSupabaseConfigured
        ? 'Supabase connection verification failed. Refusing demo fallback.'
        : 'Supabase credentials are missing or incomplete.';
    console.error(`[VYBE] Startup failed: ${message}`);
    process.exitCode = 1;
  });
}