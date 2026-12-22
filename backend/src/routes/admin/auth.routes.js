import { Router } from 'express';
import * as authController from '../../controllers/admin/auth.controller.js';
import { createRateLimiter, ipKey } from '../../middlewares/rateLimit.js';
import { requireAdmin } from '../../middlewares/requireAdmin.js';
import { validate } from '../../middlewares/validate.js';
import { normalizeUsername } from '../../validators/admin.validators.js';
import { LoginBody } from '../../validators/auth.validators.js';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_BLOCKED = { code: 'TOO_MANY_ATTEMPTS', message: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.' };

// Brute-force protection. Only failed attempts count, so normal use never hits it.
// - 5 per username per IP: someone guessing one admin's password is stopped, while the same
//   admin signing in from another network is not affected.
// - 20 per IP overall: someone trying many usernames from one address is stopped too.
const loginLimiters = () => [
  createRateLimiter({ windowMs: LOGIN_WINDOW_MS, limit: 20, keyGenerator: ipKey, skipSuccessfulRequests: true, ...LOGIN_BLOCKED }),
  createRateLimiter({
    windowMs: LOGIN_WINDOW_MS,
    limit: 5,
    keyGenerator: (req) => `${ipKey(req)}|${normalizeUsername(String(req.body?.username ?? '')).slice(0, 64)}`,
    skipSuccessfulRequests: true,
    ...LOGIN_BLOCKED,
  }),
];

// Mounted at /api/v1/admin/auth, in front of the admin guard: login, refresh and logout must
// work without an access token. `me` has its own guard.
export function authRoutes() {
  const router = Router();
  router.post('/login', ...loginLimiters(), validate({ body: LoginBody }), authController.login);
  router.post('/refresh', authController.refresh);
  router.post('/logout', authController.logout);
  router.get('/me', requireAdmin(), authController.me);
  return router;
}
