import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { listRoutes } from '../../src/routes/index.js';

// The only dashboard routes reachable without a token.
const OPEN = new Set(['POST /api/v1/admin/auth/login', 'POST /api/v1/admin/auth/refresh', 'POST /api/v1/admin/auth/logout']);

describe('admin guard', () => {
  const app = createApp();
  const adminRoutes = listRoutes().filter(({ path }) => path.startsWith('/api/v1/admin/'));

  it('the open auth routes exist', () => {
    const served = adminRoutes.map(({ method, path }) => `${method} ${path}`);
    for (const route of OPEN) expect(served).toContain(route);
  });

  it('every /admin route except login/refresh/logout → 401 without a token', async () => {
    const guarded = adminRoutes.filter(({ method, path }) => !OPEN.has(`${method} ${path}`));
    expect(guarded.length).toBeGreaterThan(0);
    for (const { method, path } of guarded) {
      const res = await request(app)[method.toLowerCase()](path.replace(/:\w+/g, 'x')).send({});
      expect(res.status, `${method} ${path}`).toBe(401);
    }
  });
});
