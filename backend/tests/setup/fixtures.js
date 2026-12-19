import request from 'supertest';
import { hashPassword } from '../../src/utils/password.js';
import { prisma } from './db.js';

export const PASSWORD = 'correct-horse-1';

export async function createAdmin(username = 'owner', password = PASSWORD) {
  return prisma.adminUser.create({ data: { username, passwordHash: await hashPassword(password) } });
}

// Set-Cookie headers → { px_at: { value, attrs: 'HttpOnly; Path=/; ...' }, ... }
export function cookiesFrom(res) {
  const list = [].concat(res.headers['set-cookie'] ?? []);
  return Object.fromEntries(
    list.map((line) => {
      const [pair, ...attrs] = line.split(';');
      const eq = pair.indexOf('=');
      return [pair.slice(0, eq).trim(), { value: decodeURIComponent(pair.slice(eq + 1)), attrs: attrs.join(';').trim() }];
    }),
  );
}

// Logs in and returns what a browser would hold afterwards.
export async function login(app, username = 'owner', password = PASSWORD) {
  const res = await request(app).post('/api/v1/admin/auth/login').send({ username, password });
  const cookies = cookiesFrom(res);
  return {
    res,
    accessToken: cookies.px_at?.value,
    refreshToken: cookies.px_rt?.value,
    // Cookie headers to send back, as the browser would.
    accessCookie: `px_at=${cookies.px_at?.value}`,
    refreshCookie: `px_rt=${cookies.px_rt?.value}`,
  };
}
