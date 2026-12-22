import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hashRefreshToken, newRefreshToken, signAccess, ttlToSeconds, verifyAccess } from '../../src/utils/tokens.js';

afterEach(() => vi.useRealTimers());

const admin = { id: 'cadmin123', username: 'owner', sessionVersion: 3 };

describe('access tokens (JWT)', () => {
  it('round-trips { sub, username, ver }', () => {
    expect(verifyAccess(signAccess(admin))).toMatchObject({ sub: 'cadmin123', username: 'owner', ver: 3 });
  });

  it('uses HS256 and carries an expiry', () => {
    const { header, payload } = jwt.decode(signAccess(admin), { complete: true });
    expect(header.alg).toBe('HS256');
    expect(payload.exp - payload.iat).toBe(ttlToSeconds('15m'));
  });

  it('rejects garbage, a token signed with another secret, and an unsigned ("none") token', () => {
    expect(verifyAccess('not-a-jwt')).toBeNull();
    expect(verifyAccess(undefined)).toBeNull();
    expect(verifyAccess(jwt.sign({ sub: admin.id }, 'y'.repeat(48)))).toBeNull();
    expect(verifyAccess(jwt.sign({ sub: admin.id }, null, { algorithm: 'none' }))).toBeNull();
  });

  it('rejects an expired token', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const token = signAccess(admin);
    vi.setSystemTime(Date.now() + 16 * 60 * 1000);
    expect(verifyAccess(token)).toBeNull();
  });
});

describe('refresh tokens', () => {
  it('are 32 random bytes in base64url, stored only as a SHA-256 hash', () => {
    const { token, tokenHash } = newRefreshToken();
    expect(token).toMatch(/^[\w-]{43}$/);
    expect(tokenHash).toBe(createHash('sha256').update(token).digest('hex'));
    expect(hashRefreshToken(token)).toBe(tokenHash);
    expect(newRefreshToken().token).not.toBe(token);
  });
});

describe('ttlToSeconds', () => {
  it('reads s, m, h and d', () => {
    expect(ttlToSeconds('30s')).toBe(30);
    expect(ttlToSeconds('15m')).toBe(900);
    expect(ttlToSeconds('1h')).toBe(3600);
    expect(ttlToSeconds('7d')).toBe(604800);
  });
});
