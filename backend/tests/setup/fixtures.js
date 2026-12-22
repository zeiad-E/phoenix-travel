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

// ── Catalog ──────────────────────────────────────────────────────────────────────────────
// Rows created straight in the database, for tests that need a catalog to read.

export const lt = (en, ar = `${en} بالعربي`) => ({ en, ar });

let serial = 0;
const nextSlug = (prefix) => `${prefix}-${(serial += 1)}`;

export function makeCategory(overrides = {}) {
  const slug = overrides.slug ?? nextSlug('category');
  return prisma.category.create({ data: { slug, bookingMode: 'UNIT', name: lt(slug), ...overrides } });
}

export function makeHotel(overrides = {}) {
  const slug = overrides.slug ?? nextSlug('hotel');
  return prisma.hotel.create({ data: { slug, name: lt(slug), ...overrides } });
}

export function makeItem(category, overrides = {}) {
  const slug = overrides.slug ?? nextSlug('item');
  return prisma.item.create({
    data: { slug, categoryId: category.id, name: lt(slug), priceUnit: 'PER_NIGHT', basePrice: '500.00', ...overrides },
  });
}

export function makeImage(overrides = {}) {
  const name = nextSlug('photo');
  return prisma.media.create({
    data: {
      kind: 'IMAGE',
      path: `test/${name}-1600.webp`,
      variants: { 480: `test/${name}-480.webp`, 1600: `test/${name}-1600.webp` },
      width: 1600,
      height: 1067,
      mime: 'image/webp',
      ...overrides,
    },
  });
}

// A booking row, so delete rules that depend on bookings can be tested before P5.
export function makeBooking(item, overrides = {}) {
  return prisma.booking.create({
    data: {
      reference: nextSlug('PX-TEST'),
      itemId: item.id,
      startDate: new Date('2027-08-08T00:00:00Z'),
      endDate: new Date('2027-08-10T00:00:00Z'),
      customerName: 'Test Guest',
      customerPhone: '+201000000000',
      itemSnapshot: {},
      priceBreakdown: {},
      totalPrice: '1000.00',
      ...overrides,
    },
  });
}
