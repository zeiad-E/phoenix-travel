import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { logger } from './logger.js';

// Dashboard sign-in uses two tokens:
// - Access token: a JWT (HS256), valid ACCESS_TOKEN_TTL (15 min). Never stored server-side.
// - Refresh token: 32 random bytes, valid REFRESH_TOKEN_DAYS (7). Only its SHA-256 is stored
//   (RefreshToken table), so a copy of the database cannot be used to sign in.

const ALGORITHM = 'HS256';
const ISSUER = 'phoenix-travel-api';
const AUDIENCE = 'phoenix-dashboard';

// Production always has a real secret (config/env.js refuses to start otherwise). A dev
// machine without one gets a random secret per process: tokens stop working on restart.
const secret = config.jwtAccessSecret ?? randomBytes(48).toString('base64url');
if (!config.jwtAccessSecret && !config.isTest) {
  logger.warn('JWT_ACCESS_SECRET is not set: using a temporary secret, so sign-ins end when the server restarts.');
}

const UNIT_SECONDS = { s: 1, m: 60, h: 3600, d: 86400 };

// '15m' → 900. The format is checked in config/env.js.
export const ttlToSeconds = (ttl) => Number(ttl.slice(0, -1)) * UNIT_SECONDS[ttl.at(-1)];

export const accessTokenSeconds = ttlToSeconds(config.accessTokenTtl);
export const refreshTokenSeconds = config.refreshTokenDays * UNIT_SECONDS.d;

// `ver` is the admin's sessionVersion: a password change raises it, which ends the token at once.
export function signAccess(admin) {
  return jwt.sign({ username: admin.username, ver: admin.sessionVersion }, secret, {
    algorithm: ALGORITHM,
    subject: admin.id,
    issuer: ISSUER,
    audience: AUDIENCE,
    expiresIn: accessTokenSeconds,
  });
}

// The token's claims ({ sub, username, ver, ... }) if it is genuine and unexpired, else null.
// Pinning the algorithm rejects unsigned ("none") and algorithm-swapped tokens.
export function verifyAccess(token) {
  if (typeof token !== 'string' || token === '') return null;
  try {
    return jwt.verify(token, secret, { algorithms: [ALGORITHM], issuer: ISSUER, audience: AUDIENCE });
  } catch {
    return null;
  }
}

export const hashRefreshToken = (token) => createHash('sha256').update(token).digest('hex');

export function newRefreshToken() {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashRefreshToken(token) };
}
