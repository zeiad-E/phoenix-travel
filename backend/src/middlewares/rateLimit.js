import { rateLimit } from 'express-rate-limit';
import { tooManyRequests } from '../utils/httpError.js';

// Builds a per-IP limiter whose rejections use the API's error shape (429 + Retry-After).
// The store is in memory, which is right for one backend process. Running several
// processes would need a shared store (e.g. Postgres or Redis) so limits add up.
export function createRateLimiter({ windowMs, limit, code = 'TOO_MANY_REQUESTS', message, keyGenerator }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...(keyGenerator && { keyGenerator }),
    handler: (_req, _res, next) => next(tooManyRequests(code, message)),
  });
}
