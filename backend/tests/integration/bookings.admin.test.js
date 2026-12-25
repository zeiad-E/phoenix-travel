import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma, resetData } from '../setup/db.js';
import { createAdmin, login, makeBooking, makeCategory, makeItem } from '../setup/fixtures.js';

const BOOKINGS = '/api/v1/admin/bookings';
const HOUR = 60 * 60 * 1000;
const day = (value) => new Date(`${value}T00:00:00Z`);
const inHours = (hours) => new Date(Date.now() + hours * HOUR);
let app;
let owner;
let session;
let apartments;
let flat;

beforeEach(async () => {
  await resetData();
  app = createApp();
  owner = await createAdmin('owner');
  session = await login(app, 'owner');
  apartments = await makeCategory({ slug: 'apartments', bookingMode: 'UNIT' });
  flat = await makeItem(apartments, { slug: 'flat', basePrice: '600.00' });
});
afterAll(() => prisma.$disconnect());

const admin = {
  get: (path) => request(app).get(path).set('Cookie', session.accessCookie),
  post: (path, body) => request(app).post(path).set('Cookie', session.accessCookie).send(body),
  patch: (path, body) => request(app).patch(path).set('Cookie', session.accessCookie).send(body),
};
const setStatus = (booking, status) => admin.post(`${BOOKINGS}/${booking.id}/status`, { status });
const error = (res) => [res.status, res.body.error?.code];
const manual = (overrides = {}) => ({
  itemId: flat.id,
  startDate: '2027-08-08',
  endDate: '2027-08-10',
  customerName: 'Phone Guest',
  customerPhone: '+201001234567',
  ...overrides,
});

describe('booking status', () => {
  it('confirm pending', async () => {
    const booking = await makeBooking(flat, { holdExpiresAt: inHours(1) });
    const res = await setStatus(booking, 'CONFIRMED');
    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({ status: 'CONFIRMED', holdExpiresAt: null, statusChangedBy: { id: owner.id, username: 'owner' } });
    expect(res.body.booking.confirmedAt).not.toBeNull();
    expect((await setStatus(booking, 'COMPLETED')).body.booking.status).toBe('COMPLETED');
  });

  it('cannot confirm expired → INVALID_TRANSITION', async () => {
    const expired = await makeBooking(flat, { status: 'EXPIRED' });
    const lapsed = await makeBooking(flat, { status: 'PENDING', holdExpiresAt: inHours(-1) }); // the job has not run yet
    for (const booking of [expired, lapsed]) {
      const res = await setStatus(booking, 'CONFIRMED');
      expect(error(res)).toEqual([422, 'INVALID_TRANSITION']);
      expect(res.body.error.details).toEqual({ from: 'EXPIRED', to: 'CONFIRMED' });
    }
  });

  it('allows only the listed changes', async () => {
    const allowed = { PENDING: ['CONFIRMED', 'CANCELLED'], CONFIRMED: ['COMPLETED', 'CANCELLED', 'NO_SHOW'], COMPLETED: [], CANCELLED: [], NO_SHOW: [], EXPIRED: [] };
    const statuses = Object.keys(allowed);
    for (const from of statuses) {
      for (const to of statuses) {
        const booking = await makeBooking(flat, { status: from, holdExpiresAt: from === 'PENDING' ? inHours(1) : null });
        expect([from, to, (await setStatus(booking, to)).status]).toEqual([from, to, allowed[from].includes(to) ? 200 : 422]);
      }
    }
  });

  it('cancel releases inventory', async () => {
    const booking = await makeBooking(flat, { status: 'CONFIRMED' });
    expect(error(await admin.post(BOOKINGS, manual()))).toEqual([409, 'BOOKING_UNAVAILABLE']);
    expect((await setStatus(booking, 'CANCELLED')).body.booking.cancelledAt).not.toBeNull();
    expect((await admin.post(BOOKINGS, manual())).status).toBe(201);
  });

  it('extends a hold, but not one that ran out', async () => {
    const booking = await makeBooking(flat, { holdExpiresAt: inHours(2) });
    const res = await admin.post(`${BOOKINGS}/${booking.id}/extend-hold`, { hours: 24 });
    expect(new Date(res.body.booking.holdExpiresAt) - booking.holdExpiresAt).toBe(24 * HOUR);
    const lapsed = await makeBooking(flat, { holdExpiresAt: inHours(-1) });
    expect(error(await admin.post(`${BOOKINGS}/${lapsed.id}/extend-hold`, { hours: 24 }))).toEqual([422, 'INVALID_TRANSITION']);
  });
});

describe('manual bookings', () => {
  it('manual booking blocks dates', async () => {
    const res = await admin.post(BOOKINGS, manual({ status: 'CONFIRMED', internalNotes: 'Paid by phone' }));
    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      source: 'ADMIN',
      status: 'CONFIRMED',
      totalPrice: '1200.00',
      holdExpiresAt: null,
      internalNotes: 'Paid by phone',
      createdBy: { username: 'owner' },
      item: { slug: 'flat', category: { slug: 'apartments' } },
    });
    expect(res.body.booking.whatsappUrl).toContain('https://wa.me/201001234567?text=');
    const nights = await request(app).get('/api/v1/items/flat/availability?from=2027-08-08&to=2027-08-11');
    expect(nights.body.data.map((night) => night.available)).toEqual([0, 0, 1]);
  });

  it('may use a WhatsApp-only or hidden item, never an archived one', async () => {
    const quiet = await makeItem(apartments, { whatsappOnly: true, active: false });
    expect((await admin.post(BOOKINGS, manual({ itemId: quiet.id }))).body.booking.status).toBe('PENDING');
    const old = await makeItem(apartments, { archivedAt: new Date() });
    expect(error(await admin.post(BOOKINGS, manual({ itemId: old.id })))).toEqual([422, 'BOOKING_NOT_ALLOWED']);
  });
});

describe('finding and editing bookings', () => {
  it('search by phone', async () => {
    const mona = await makeBooking(flat, { customerName: 'Mona Adel', customerPhone: '+201001234567' });
    await makeBooking(flat, { customerName: 'Karim Ali', customerPhone: '+201222222222' });
    const found = async (q) => (await admin.get(`${BOOKINGS}?q=${encodeURIComponent(q)}`)).body.data.map((row) => row.id);
    for (const q of ['01001234567', '+20 100 123', 'mona', mona.reference.toLowerCase()]) expect(await found(q)).toEqual([mona.id]);
    expect(await found('nobody')).toEqual([]);
  });

  it('filters, newest first, in pages', async () => {
    const other = await makeCategory({ bookingMode: 'UNIT' });
    const first = await makeBooking(flat, { status: 'CONFIRMED' });
    const second = await makeBooking(flat, { startDate: day('2027-09-01'), endDate: day('2027-09-02') });
    const third = await makeBooking(await makeItem(other));
    const ids = async (query) => (await admin.get(`${BOOKINGS}?${query}`)).body.data.map((row) => row.id);
    expect(await ids('')).toEqual([third.id, second.id, first.id]);
    expect(await ids('status=CONFIRMED')).toEqual([first.id]);
    expect(await ids(`categoryId=${other.id}`)).toEqual([third.id]);
    expect(await ids(`itemId=${flat.id}&from=2027-08-09`)).toEqual([second.id]);
    expect(await ids('from=2027-08-08&to=2027-08-08')).toEqual([third.id, first.id]);
    const page = await admin.get(`${BOOKINGS}?page=2&pageSize=2`);
    expect(page.body.meta).toEqual({ page: 2, pageSize: 2, total: 3 });
    expect(page.body.data.map((row) => row.id)).toEqual([first.id]);
  });

  it('edits notes, deposit and payment status only', async () => {
    const booking = await makeBooking(flat);
    const res = await admin.patch(`${BOOKINGS}/${booking.id}`, { internalNotes: 'Called', depositReceived: true, paymentStatus: 'PAID', status: 'CONFIRMED' });
    expect(res.body.booking).toMatchObject({ internalNotes: 'Called', depositReceived: true, paymentStatus: 'PAID', status: 'PENDING' });
    expect((await admin.get(`${BOOKINGS}/${booking.id}`)).body.booking.internalNotes).toBe('Called');
    expect(error(await admin.patch(`${BOOKINGS}/${booking.id}`, {}))).toEqual([400, 'VALIDATION_FAILED']);
    expect(error(await admin.get(`${BOOKINGS}/missing`))).toEqual([404, 'BOOKING_NOT_FOUND']);
  });
});

describe('GET /admin/calendar', () => {
  it('calendar shows booked nights', async () => {
    const booking = await makeBooking(flat, { status: 'CONFIRMED', customerName: 'Mona Adel' });
    await makeBooking(flat, { status: 'CANCELLED' });
    await prisma.availabilityBlock.create({ data: { itemId: flat.id, startDate: day('2027-08-10'), endDate: day('2027-08-11'), note: 'Painting' } });
    await makeItem(await makeCategory({ bookingMode: 'ACTIVITY' }), { priceUnit: 'PER_PERSON' });

    const res = await admin.get('/api/v1/admin/calendar?from=2027-08-07&to=2027-08-12');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    const [row] = res.body.data;
    expect(row.item).toMatchObject({ slug: 'flat', stockQuantity: 1, category: { slug: 'apartments' }, hotel: null });
    expect(row.nights.map((night) => night.available)).toEqual([1, 0, 0, 0, 1]);
    expect(row.bookings).toEqual([
      { id: booking.id, reference: booking.reference, status: 'CONFIRMED', customerName: 'Mona Adel', startDate: '2027-08-08', endDate: '2027-08-10', quantity: 1 },
    ]);
    expect(row.blocks).toMatchObject([{ startDate: '2027-08-10', endDate: '2027-08-11', note: 'Painting' }]);
    const none = await makeCategory();
    expect((await admin.get(`/api/v1/admin/calendar?from=2027-08-07&to=2027-08-12&categoryId=${none.id}`)).body.data).toEqual([]);
  });

  it('keeps an archived apartment whose guests are still to come', async () => {
    await makeBooking(flat, { status: 'CONFIRMED' });
    await prisma.item.update({ where: { id: flat.id }, data: { archivedAt: new Date() } });
    const rows = async (range) => (await admin.get(`/api/v1/admin/calendar?${range}`)).body.data.length;
    expect(await rows('from=2027-08-07&to=2027-08-12')).toBe(1);
    expect(await rows('from=2027-08-10&to=2027-08-12')).toBe(0);
  });

  it('refuses impossible and too long ranges', async () => {
    for (const range of ['from=2027-02-30&to=2027-03-02', 'from=2027-01-01&to=2028-01-01']) {
      expect(error(await admin.get(`/api/v1/admin/calendar?${range}`))).toEqual([400, 'VALIDATION_FAILED']);
    }
  });

  it('needs sign-in', async () => {
    expect((await request(app).get('/api/v1/admin/calendar?from=2027-08-07&to=2027-08-12')).status).toBe(401);
  });
});
