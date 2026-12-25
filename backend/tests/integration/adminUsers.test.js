import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { ensureAdmin } from '../../src/db/seed/admin.js';
import * as adminUserService from '../../src/services/adminUser.service.js';
import * as authService from '../../src/services/auth.service.js';
import { prisma, resetData } from '../setup/db.js';
import { PASSWORD, cookiesFrom, createAdmin, login } from '../setup/fixtures.js';

const ADMINS = '/api/v1/admin/admins';
let app;
let owner;
let ownerSession;

beforeEach(async () => {
  await resetData();
  app = createApp();
  owner = await createAdmin('owner');
  ownerSession = await login(app, 'owner');
});
afterAll(() => prisma.$disconnect());

const as = (session) => ({
  get: (path) => request(app).get(path).set('Cookie', session.accessCookie),
  post: (path, body) => request(app).post(path).set('Cookie', session.accessCookie).send(body),
  patch: (path, body) => request(app).patch(path).set('Cookie', session.accessCookie).send(body),
  delete: (path) => request(app).delete(path).set('Cookie', session.accessCookie),
});

describe('GET /admin/admins', () => {
  it('lists every admin, oldest first, without password hashes', async () => {
    await createAdmin('second');
    const res = await as(ownerSession).get(ADMINS);
    expect(res.status).toBe(200);
    expect(res.body.data.map((a) => a.username)).toEqual(['owner', 'second']);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
  });
});

describe('POST /admin/admins', () => {
  it('create admin then login as it', async () => {
    const res = await as(ownerSession).post(ADMINS, { username: 'helper', password: 'helper-pass-1' });
    expect(res.status).toBe(201);
    expect(res.body.admin).toMatchObject({ username: 'helper', lastLoginAt: null });
    expect(res.body.admin.passwordHash).toBeUndefined();
    expect((await login(app, 'helper', 'helper-pass-1')).res.status).toBe(200);
  });

  it('duplicate username → 409 USERNAME_TAKEN', async () => {
    const res = await as(ownerSession).post(ADMINS, { username: 'owner', password: 'another-pass-1' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('USERNAME_TAKEN');
  });

  it('usernames ignore case: "Owner" is taken when "owner" exists', async () => {
    const res = await as(ownerSession).post(ADMINS, { username: 'Owner', password: 'another-pass-1' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('USERNAME_TAKEN');
  });

  it('usernames are stored in lower case, and sign-in ignores case', async () => {
    const res = await as(ownerSession).post(ADMINS, { username: ' Helper ', password: 'helper-pass-1' });
    expect(res.status).toBe(201);
    expect(res.body.admin.username).toBe('helper');
    expect((await login(app, 'HELPER', 'helper-pass-1')).res.status).toBe(200);

    const second = await createAdmin('second');
    const renamed = await as(ownerSession).patch(`${ADMINS}/${second.id}`, { username: 'OWNER' });
    expect(renamed.status).toBe(409);
  });

  it('admin:create stores the username in lower case too', async () => {
    await ensureAdmin(prisma, 'Boss', 'long-enough-1');
    expect(await prisma.adminUser.findUnique({ where: { username: 'boss' } })).not.toBeNull();
    expect(await ensureAdmin(prisma, 'BOSS', 'long-enough-1')).toBe('exists');
  });

  it('bad usernames and passwords → 400 VALIDATION_FAILED', async () => {
    const cases = [
      { username: 'ab', password: 'long-enough-1' }, // too short
      { username: 'has space', password: 'long-enough-1' },
      { username: 'helper', password: 'short' },
      { username: 'helper', password: 'ك'.repeat(40) }, // 80 bytes: over bcrypt's 72
    ];
    for (const body of cases) {
      const res = await as(ownerSession).post(ADMINS, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    }
  });
});

describe('PATCH /admin/admins/:id', () => {
  it('renames an admin', async () => {
    const second = await createAdmin('second');
    const res = await as(ownerSession).patch(`${ADMINS}/${second.id}`, { username: 'renamed' });
    expect(res.status).toBe(200);
    expect(res.body.admin.username).toBe('renamed');
  });

  it('renaming to a taken username → 409 USERNAME_TAKEN; unknown id → 404; empty body → 400', async () => {
    const second = await createAdmin('second');
    expect((await as(ownerSession).patch(`${ADMINS}/${second.id}`, { username: 'owner' })).body.error.code).toBe('USERNAME_TAKEN');
    expect((await as(ownerSession).patch(`${ADMINS}/does-not-exist`, { username: 'x-name' })).status).toBe(404);
    expect((await as(ownerSession).patch(`${ADMINS}/${second.id}`, {})).status).toBe(400);
  });

  it("changing password deletes that admin's refresh tokens", async () => {
    const second = await createAdmin('second');
    const secondSession = await login(app, 'second');

    const res = await as(ownerSession).patch(`${ADMINS}/${second.id}`, { password: 'brand-new-pass' });
    expect(res.status).toBe(200);
    expect(res.headers['set-cookie']).toBeUndefined(); // the caller's own session is untouched

    const refreshed = await request(app).post('/api/v1/admin/auth/refresh').set('Cookie', secondSession.refreshCookie);
    expect(refreshed.status).toBe(401);
    expect((await login(app, 'second', PASSWORD)).res.status).toBe(401);
    expect((await login(app, 'second', 'brand-new-pass')).res.status).toBe(200);
  });

  it('changing your own password keeps this session and signs out the others', async () => {
    const otherDevice = await login(app, 'owner');
    const res = await as(ownerSession).patch(`${ADMINS}/${owner.id}`, { password: 'brand-new-pass' });
    expect(res.status).toBe(200);

    const fresh = cookiesFrom(res);
    expect(fresh.px_at.value).toBeTruthy();
    expect(fresh.px_rt.value).toBeTruthy();

    for (const old of [ownerSession, otherDevice]) {
      const r = await request(app).post('/api/v1/admin/auth/refresh').set('Cookie', old.refreshCookie);
      expect(r.status).toBe(401);
    }
    const r = await request(app).post('/api/v1/admin/auth/refresh').set('Cookie', `px_rt=${fresh.px_rt.value}`);
    expect(r.status).toBe(200);
  });
});

describe('a password change ends every session started before it', () => {
  const REFRESH = '/api/v1/admin/auth/refresh';
  const ME = '/api/v1/admin/auth/me';

  it('an access token issued before the change → 401 at once', async () => {
    const second = await createAdmin('second');
    const secondSession = await login(app, 'second');
    await as(ownerSession).patch(`${ADMINS}/${second.id}`, { password: 'brand-new-pass' });
    expect((await as(secondSession).get(ADMINS)).status).toBe(401);
  });

  it('a session built from a read taken before the change cannot be used', async () => {
    // A login or refresh that loaded the admin just before the change, then saved its token after.
    const second = await createAdmin('second');
    const staleRead = await prisma.adminUser.findUnique({ where: { id: second.id } });
    await as(ownerSession).patch(`${ADMINS}/${second.id}`, { password: 'brand-new-pass' });
    const stale = await authService.createSession(staleRead);

    expect((await request(app).post(REFRESH).set('Cookie', `px_rt=${stale.refreshToken}`)).status).toBe(401);
    expect((await request(app).get(ME).set('Authorization', `Bearer ${stale.accessToken}`)).status).toBe(401);
  });

  it('a login with the old password racing the change cannot keep a session', async () => {
    const second = await createAdmin('second');
    const change = as(ownerSession)
      .patch(`${ADMINS}/${second.id}`, { password: 'brand-new-pass' })
      .then((res) => res);
    await new Promise((resolve) => setTimeout(resolve, 150)); // the change is hashing its new password
    const racing = await login(app, 'second', PASSWORD);
    expect((await change).status).toBe(200);

    expect((await request(app).post(REFRESH).set('Cookie', racing.refreshCookie)).status).toBe(401);
    expect((await request(app).get(ME).set('Cookie', racing.accessCookie)).status).toBe(401);
  });

  it('admin:create resetting a password ends older sessions too', async () => {
    const before = await login(app, 'owner');
    await ensureAdmin(prisma, 'owner', 'brand-new-pass', { resetPassword: true });
    expect((await request(app).get(ME).set('Cookie', before.accessCookie)).status).toBe(401);
    expect((await request(app).post(REFRESH).set('Cookie', before.refreshCookie)).status).toBe(401);
  });
});

describe('DELETE /admin/admins/:id', () => {
  it('deletes another admin, whose access token stops working at once', async () => {
    const second = await createAdmin('second');
    const secondSession = await login(app, 'second');

    expect((await as(ownerSession).delete(`${ADMINS}/${second.id}`)).status).toBe(204);
    expect((await as(secondSession).get(ADMINS)).status).toBe(401);
    expect(await prisma.refreshToken.count({ where: { adminId: second.id } })).toBe(0);
  });

  it('cannot delete yourself → 422', async () => {
    await createAdmin('second');
    const res = await as(ownerSession).delete(`${ADMINS}/${owner.id}`);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('CANNOT_DELETE_SELF');
  });

  it('unknown id → 404', async () => {
    expect((await as(ownerSession).delete(`${ADMINS}/does-not-exist`)).status).toBe(404);
  });

  it('a DELETE with no body passes the JSON-only guard even with a JSON Content-Type', async () => {
    const second = await createAdmin('second');
    const res = await as(ownerSession).delete(`${ADMINS}/${second.id}`).set('Content-Type', 'application/json');
    expect(res.status).toBe(204);
  });

  it('cannot delete last admin → 422 LAST_ADMIN', async () => {
    // Through the API the caller is always a second admin, so the rule is checked in the
    // service directly: an actor whose account is already gone tries to delete the only admin.
    await expect(adminUserService.remove({ id: 'gone-actor' }, owner.id)).rejects.toMatchObject({ status: 422, code: 'LAST_ADMIN' });
    expect(await prisma.adminUser.count()).toBe(1);
  });

  it('two admins deleting each other at the same moment leave one admin, never zero', async () => {
    const second = await createAdmin('second');
    const secondSession = await login(app, 'second');

    const [a, b] = await Promise.all([as(ownerSession).delete(`${ADMINS}/${second.id}`), as(secondSession).delete(`${ADMINS}/${owner.id}`)]);
    expect([a.status, b.status].filter((s) => s === 204)).toHaveLength(1);
    expect(await prisma.adminUser.count()).toBe(1);
  });
});
