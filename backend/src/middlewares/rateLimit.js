import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { tooManyRequests } from '../utils/httpError.js';

// Builds a per-IP limiter whose rejections use the API's error shape (429 + Retry-After).
// The store is in memory, which is right for one backend process. Running several
// processes would need a shared store (e.g. Postgres or Redis) so limits add up.
// skipSuccessfulRequests: count only requests that end in an error (e.g. failed logins).
export function createRateLimiter({ windowMs, limit, code = 'TOO_MANY_REQUESTS', message, keyGenerator, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests,
    ...(keyGenerator && { keyGenerator }),
    handler: (_req, _res, next) => next(tooManyRequests(code, message)),
  });
}

// The visitor's IP as a rate-limit key. IPv6 addresses are grouped by /56 network, since one
// person often controls a whole IPv6 block.
export const ipKey = (req) => ipKeyGenerator(req.ip);
