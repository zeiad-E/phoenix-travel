import { Router } from 'express';
import { API_PREFIX } from '../config/constants.js';
import { healthRoutes } from './public/health.routes.js';

// Every route module of the API, by the path it is mounted at under /api/v1.
// To add a resource: write routes/{public,admin}/x.routes.js (a function returning a
// Router) and add one line here. Admin modules mount under /admin and add requireAdmin
// inside their own router.
//
// Each entry is a factory, so every app instance (each test, for example) gets fresh
// routers with their own rate-limit counters.
const MODULES = [
  ['/health', healthRoutes],
];

export function createApiRouter() {
  const router = Router();
  for (const [path, routes] of MODULES) router.use(path, routes());
  return router;
}

// Every METHOD + full path the API serves, e.g. { method: 'GET', path: '/api/v1/health' }.
// The OpenAPI coverage test uses it to prove every route is documented.
export function listRoutes() {
  return MODULES.flatMap(([base, routes]) =>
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
