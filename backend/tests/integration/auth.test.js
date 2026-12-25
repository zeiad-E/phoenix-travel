import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma, resetData } from '../setup/db.js';
import { PASSWORD, cookiesFrom, createAdmin, login } from '../setup/fixtures.js';

const AUTH = '/api/v1/admin/auth';
let app;
let owner;

beforeEach(async () => {
  await resetData();
  app = createApp(); // fresh rate-limit counters for every test
  owner = await createAdmin('owner');
});
afterEach(() => vi.useRealTimers());
afterAll(() => prisma.$disconnect());

describe('POST /admin/auth/login', () => {
  it('login with correct password sets both cookies and returns admin without passwordHash', async () => {
    const res = await request(app).post(`${AUTH}/login`).send({ username: 'owner', password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.admin).toMatchObject({ id: owner.id, username: 'owner' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.expiresIn).toBe(900);
    expect(res.body.refreshToken).toBeUndefined(); // only ever in the httpOnly cookie

    const { px_at, px_rt } = cookiesFrom(res);
    expect(px_at.attrs).toMatch(/HttpOnly/);
    expect(px_at.attrs).toMatch(/SameSite=Lax/);
    expect(px_at.attrs).toMatch(/Path=\/(;|$)/);
    expect(px_at.attrs).toMatch(/Max-Age=900/);
    expect(px_rt.attrs).toMatch(/HttpOnly/);
    expect(px_rt.attrs).toMatch(/Path=\/api\/v1\/admin\/auth/);
    expect(px_rt.attrs).toMatch(/Max-Age=604800/);

    const rows = await prisma.refreshToken.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).not.toBe(px_rt.value); // only the hash is stored
    expect((await prisma.adminUser.findUnique({ where: { id: owner.id } })).lastLoginAt).toBeInstanceOf(Date);
  });

  it('wrong password → 401 INVALID_CREDENTIALS (same message as unknown user)', async () => {
    const wrong = await request(app).post(`${AUTH}/login`).send({ username: 'owner', password: 'wrong-password' });
    const unknown = await request(app).post(`${AUTH}/login`).send({ username: 'nobody', password: 'wrong-password' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('6th attempt → 429, even with the right password', async () => {
    for (let i = 0; i < 5; i += 1) {
      const res = await request(app).post(`${AUTH}/login`).send({ username: 'owner', password: 'wrong-password' });
      expect(res.status).toBe(401);
    }
    const res = await request(app).post(`${AUTH}/login`).send({ username: 'owner', password: PASSWORD });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('TOO_MANY_ATTEMPTS');
  });

  it('successful logins do not count toward the limit', async () => {
    for (let i = 0; i < 6; i += 1) {
      expect((await login(app)).res.status).toBe(200);
    }
  });

  it('locking one username does not lock another', async () => {
    await createAdmin('second');
    for (let i = 0; i < 6; i += 1) {
      await request(app).post(`${AUTH}/login`).send({ username: 'owner', password: 'wrong-password' });
    }
    expect((await login(app, 'second')).res.status).toBe(200);
  });

  it('one IP cannot try many usernames: 21st failed attempt from the IP → 429', async () => {
    for (let i = 0; i < 20; i += 1) {
      await request(app).post(`${AUTH}/login`).send({ username: `guess${i}`, password: 'wrong-password' });
    }
    const res = await request(app).post(`${AUTH}/login`).send({ username: 'guess-new', password: 'wrong-password' });
    expect(res.status).toBe(429);
  }, 30_000); // 21 bcrypt comparisons at ~250 ms each, on purpose

  it('the username ignores case and surrounding spaces', async () => {
    const res = await request(app).post(`${AUTH}/login`).send({ username: ' Owner ', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.admin.username).toBe('owner');
  });

  it('missing fields → 400 VALIDATION_FAILED', async () => {
    const res = await request(app).post(`${AUTH}/login`).send({ username: 'owner' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('GET /admin/auth/me', () => {
  it('me without token → 401', async () => {
    const res = await request(app).get(`${AUTH}/me`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('me with Bearer token → 200', async () => {
    const { res: loginRes } = await login(app);
    const res = await request(app).get(`${AUTH}/me`).set('Authorization', `Bearer ${loginRes.body.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.admin).toMatchObject({ id: owner.id, username: 'owner' });
  });

  it('me with the px_at cookie → 200', async () => {
    const { accessCookie } = await login(app);
    const res = await request(app).get(`${AUTH}/me`).set('Cookie', accessCookie);
    expect(res.status).toBe(200);
  });

  it('me with expired access token → 401', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { accessCookie } = await login(app);
    vi.setSystemTime(Date.now() + 16 * 60 * 1000);
    const res = await request(app).get(`${AUTH}/me`).set('Cookie', accessCookie);
    expect(res.status).toBe(401);
  });

  it('a forged token (other secret, or unsigned) → 401', async () => {
    const other = jwt.sign({ sub: owner.id, username: 'owner' }, 'z'.repeat(48));
    const unsigned = jwt.sign({ sub: owner.id, username: 'owner' }, null, { algorithm: 'none' });
    for (const token of [other, unsigned]) {
      const res = await request(app).get(`${AUTH}/me`).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(401);
    }
  });

  it("deleted admin's access token → 401", async () => {
    const { accessCookie } = await login(app);
    await prisma.adminUser.delete({ where: { id: owner.id } });
    const res = await request(app).get(`${AUTH}/me`).set('Cookie', accessCookie);
    expect(res.status).toBe(401);
  });
});

describe('POST /admin/auth/refresh', () => {
  it('refresh rotates: new cookie works, the old refresh token → 401', async () => {
    const first = await login(app);
    const res = await request(app).post(`${AUTH}/refresh`).set('Cookie', first.refreshCookie);
    expect(res.status).toBe(200);
    const next = cookiesFrom(res);
    expect(next.px_rt.value).not.toBe(first.refreshToken);

    const me = await request(app).get(`${AUTH}/me`).set('Cookie', `px_at=${next.px_at.value}`);
    expect(me.status).toBe(200);

    const reused = await request(app).post(`${AUTH}/refresh`).set('Cookie', first.refreshCookie);
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('INVALID_REFRESH_TOKEN');

    const again = await request(app).post(`${AUTH}/refresh`).set('Cookie', `px_rt=${next.px_rt.value}`);
    expect(again.status).toBe(200);
    expect(await prisma.refreshToken.count()).toBe(1);
  });

  it('the request that loses a refresh race leaves the cookies alone (two tabs refreshing at once)', async () => {
    const { refreshCookie } = await login(app);
    const results = await Promise.all([1, 2].map(() => request(app).post(`${AUTH}/refresh`).set('Cookie', refreshCookie)));
    const loser = results.find((res) => res.status === 401);
    expect(loser.headers['set-cookie']).toBeUndefined(); // the winner's new cookies must survive
  });

  it('without a refresh cookie → 401', async () => {
    const res = await request(app).post(`${AUTH}/refresh`);
    expect(res.status).toBe(401);
  });

  it('an expired refresh token → 401', async () => {
    const { refreshCookie } = await login(app);
    await prisma.refreshToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await request(app).post(`${AUTH}/refresh`).set('Cookie', refreshCookie);
    expect(res.status).toBe(401);
  });

  it('the same refresh token used twice at once: exactly one succeeds', async () => {
    const { refreshCookie } = await login(app);
    const results = await Promise.all([1, 2].map(() => request(app).post(`${AUTH}/refresh`).set('Cookie', refreshCookie)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
    expect(await prisma.refreshToken.count()).toBe(1);
  });
});

describe('POST /admin/auth/logout', () => {
  it('logout: refresh token no longer works, and both cookies are cleared', async () => {
    const { refreshCookie } = await login(app);
    const res = await request(app).post(`${AUTH}/logout`).set('Cookie', refreshCookie);
    expect(res.status).toBe(204);
    const cleared = cookiesFrom(res);
    expect(cleared.px_at.value).toBe('');
    expect(cleared.px_rt.value).toBe('');
    expect(cleared.px_rt.attrs).toMatch(/Path=\/api\/v1\/admin\/auth/);

    const after = await request(app).post(`${AUTH}/refresh`).set('Cookie', refreshCookie);
    expect(after.status).toBe(401);
  });

  it('logout without a cookie still answers 204', async () => {
    expect((await request(app).post(`${AUTH}/logout`)).status).toBe(204);
  });
});

describe('CSRF defence: admin writes accept JSON (or multipart) only', () => {
  it('form-urlencoded POST to admin route → 415', async () => {
    const res = await request(app).post(`${AUTH}/login`).type('form').send({ username: 'owner', password: PASSWORD });
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
  });

  it('text/plain POST to admin route → 415', async () => {
    const res = await request(app).post(`${AUTH}/login`).set('Content-Type', 'text/plain').send('{"username":"owner"}');
    expect(res.status).toBe(415);
  });
});
