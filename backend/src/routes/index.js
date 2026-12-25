import { Router } from 'express';
import { API_PREFIX } from '../config/constants.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { requireJsonBody } from '../middlewares/requireJsonBody.js';
import { adminUsersRoutes } from './admin/adminUsers.routes.js';
import { adminBookingsRoutes, adminCalendarRoutes } from './admin/bookings.routes.js';
import { adminCategoriesRoutes } from './admin/categories.routes.js';
import { adminDashboardRoutes } from './admin/dashboard.routes.js';
import { adminHotelsRoutes } from './admin/hotels.routes.js';
import { adminItemPartRoutes, adminItemsRoutes } from './admin/items.routes.js';
import { adminMediaRoutes } from './admin/media.routes.js';
import { authRoutes } from './admin/auth.routes.js';
import { adminReportsRoutes } from './admin/reports.routes.js';
import { adminReviewsRoutes } from './admin/reviews.routes.js';
import { adminSettingsRoutes } from './admin/settings.routes.js';
import { bookingsRoutes } from './public/bookings.routes.js';
import { categoriesRoutes } from './public/categories.routes.js';
import { healthRoutes } from './public/health.routes.js';
import { hotelsRoutes } from './public/hotels.routes.js';
import { itemsRoutes } from './public/items.routes.js';
import { paymentsRoutes } from './public/payments.routes.js';
import { reviewsRoutes } from './public/reviews.routes.js';
import { settingsRoutes } from './public/settings.routes.js';

// Every route module of the API, by the path it is mounted at. To add a resource, write
// routes/{public,admin}/x.routes.js (a function returning a Router) and add one line below.
//
// Each entry is a factory, so every app instance (each test, for example) gets fresh
// routers with their own rate-limit counters.

// Open to everyone, under /api/v1.
const PUBLIC_MODULES = [
  ['/health', healthRoutes],
  ['/settings', settingsRoutes],
  ['/categories', categoriesRoutes],
  ['/hotels', hotelsRoutes],
  ['/items', itemsRoutes],
  ['/bookings', bookingsRoutes],
  ['/payments', paymentsRoutes],
  ['/reviews', reviewsRoutes],
];

// Sign-in routes under /api/v1/admin/auth. They sit in front of the admin guard, because
// login, refresh and logout must work without an access token.
const AUTH_MODULE = ['/auth', authRoutes];

// The dashboard, under /api/v1/admin. Every module here sits behind requireAdmin, which runs
// before any of them, so an unknown /admin path also answers 401 to a visitor and reveals nothing.
const ADMIN_MODULES = [
  ['/admins', adminUsersRoutes],
  ['/settings', adminSettingsRoutes],
  ['/categories', adminCategoriesRoutes],
  ['/hotels', adminHotelsRoutes],
  ['/items', adminItemsRoutes],
  ...adminItemPartRoutes, // /routes, /slots, /price-rules, /blocks
  ['/media', adminMediaRoutes],
  ['/bookings', adminBookingsRoutes],
  ['/calendar', adminCalendarRoutes],
  ['/reviews', adminReviewsRoutes],
  ['/dashboard', adminDashboardRoutes],
  ['/reports', adminReportsRoutes],
];

export function createApiRouter() {
  const router = Router();
  for (const [path, routes] of PUBLIC_MODULES) router.use(path, routes());

  const admin = Router();
  admin.use(requireJsonBody()); // CSRF defence for every dashboard write, sign-in included
  admin.use(AUTH_MODULE[0], AUTH_MODULE[1]());
  admin.use(requireAdmin());
  for (const [path, routes] of ADMIN_MODULES) admin.use(path, routes());
  router.use('/admin', admin);

  return router;
}

// Every METHOD + full path the API serves, e.g. { method: 'GET', path: '/api/v1/health' }.
// The OpenAPI coverage test uses it to prove every route is documented.
export function listRoutes() {
  const modules = [...PUBLIC_MODULES, ...[AUTH_MODULE, ...ADMIN_MODULES].map(([path, routes]) => [`/admin${path}`, routes])];
  return modules.flatMap(([base, routes]) =>
    routes()
      .stack.filter((layer) => layer.route)
      .flatMap((layer) => {
        const sub = layer.route.path === '/' ? '' : layer.route.path;
        return Object.keys(layer.route.methods).map((method) => ({
          method: method.toUpperCase(),
          path: `${API_PREFIX}${base}${sub}`,
        }));
      }),
  );
}
