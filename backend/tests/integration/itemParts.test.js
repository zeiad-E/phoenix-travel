import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { lockRow } from '../../src/models/item.model.js';
import { prisma, resetData } from '../setup/db.js';
import { createAdmin, login, lt, makeBooking, makeCategory, makeHotel, makeItem } from '../setup/fixtures.js';

let app;
let session;
let apartment;
let room;
let taxi;
let safari;

beforeEach(async () => {
  await resetData();
  app = createApp();
  await createAdmin('owner');
  session = await login(app, 'owner');
  apartment = await makeItem(await makeCategory({ bookingMode: 'UNIT' }));
  room = await makeItem(await makeCategory({ bookingMode: 'STOCK' }), { hotelId: (await makeHotel()).id, stockQuantity: 5 });
  taxi = await makeItem(await makeCategory({ bookingMode: 'ROUTE' }), { priceUnit: 'PER_VEHICLE', basePrice: null });
  safari = await makeItem(await makeCategory({ bookingMode: 'ACTIVITY' }), { priceUnit: 'PER_PERSON' });
});
afterAll(() => prisma.$disconnect());

const admin = {
  get: (path) => request(app).get(path).set('Cookie', session.accessCookie),
  post: (path, body) => request(app).post(path).set('Cookie', session.accessCookie).send(body),
  patch: (path, body) => request(app).patch(path).set('Cookie', session.accessCookie).send(body),
  delete: (path) => request(app).delete(path).set('Cookie', session.accessCookie),
};
// How many queries wait for a lock right now.
const waiting = async () =>
  (await prisma.$queryRaw`SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`).length;
const items = (item, part) => `/api/v1/admin/items/${item.id}/${part}`;

describe('vehicle routes', () => {
  it('adds, lists, edits and deletes routes on a vehicle', async () => {
    const created = await admin.post(items(taxi, 'routes'), { from: lt('City', 'المدينة'), to: lt('Beach', 'الشاطئ'), price: 150, roundTripPrice: '270' });
    expect(created.status).toBe(201);
    expect(created.body.route).toMatchObject({ price: '150.00', roundTripPrice: '270.00', active: true, from: { en: 'City', ar: 'المدينة' } });

    const id = created.body.route.id;
    expect((await admin.patch(`/api/v1/admin/routes/${id}`, { price: '175.50', active: false })).body.route).toMatchObject({ price: '175.50', active: false });
    expect((await admin.get(items(taxi, 'routes'))).body.data).toHaveLength(1);
    expect((await admin.delete(`/api/v1/admin/routes/${id}`)).status).toBe(204);
    expect((await admin.patch(`/api/v1/admin/routes/${id}`, { price: 1 })).status).toBe(404);
  });

  it('route only allowed on ROUTE items', async () => {
    const res = await admin.post(items(apartment, 'routes'), { from: lt('A'), to: lt('B'), price: 100 });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('WRONG_BOOKING_MODE');
  });

  it('validates route fields', async () => {
    for (const body of [{ from: lt('A'), to: lt('B') }, { from: { en: 'A' }, to: lt('B'), price: 1 }, { from: lt('A'), to: lt('B'), price: -5 }]) {
      expect((await admin.post(items(taxi, 'routes'), body)).status, JSON.stringify(body)).toBe(400);
    }
    expect((await admin.post('/api/v1/admin/items/no-such-item/routes', { from: lt('A'), to: lt('B'), price: 1 })).status).toBe(404);
  });

  it('a route is never free: prices of 0 → 400', async () => {
    const route = { from: lt('A'), to: lt('B'), price: 100 };
    expect((await admin.post(items(taxi, 'routes'), { ...route, price: 0 })).status).toBe(400);
    expect((await admin.post(items(taxi, 'routes'), { ...route, roundTripPrice: '0.00' })).status).toBe(400);
    const { id } = (await admin.post(items(taxi, 'routes'), route)).body.route;
    expect((await admin.patch(`/api/v1/admin/routes/${id}`, { price: 0 })).status).toBe(400);
  });
});

describe('time slots', () => {
  it('adds and edits slots on an activity', async () => {
    const created = await admin.post(items(safari, 'slots'), { startTime: '19:00', label: lt('Sunset', 'الغروب') });
    expect(created.status).toBe(201);
    expect(created.body.slot).toMatchObject({ startTime: '19:00', active: true, label: { en: 'Sunset', ar: 'الغروب' } });
    const edited = await admin.patch(`/api/v1/admin/slots/${created.body.slot.id}`, { startTime: '18:30' });
    expect(edited.body.slot.startTime).toBe('18:30');
    expect((await admin.post(items(safari, 'slots'), { startTime: '25:00' })).status).toBe(400);
  });

  it('slot only on ACTIVITY items', async () => {
    const res = await admin.post(items(taxi, 'slots'), { startTime: '10:00' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('WRONG_BOOKING_MODE');
  });

  it('two active slots cannot start at the same time → 409 SLOT_TIME_TAKEN', async () => {
    await admin.post(items(safari, 'slots'), { startTime: '19:00' });
    const res = await admin.post(items(safari, 'slots'), { startTime: '19:00' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SLOT_TIME_TAKEN');
  });

  it('delete slot with bookings → 409 SLOT_HAS_BOOKINGS', async () => {
    const slot = (await admin.post(items(safari, 'slots'), { startTime: '19:00' })).body.slot;
    await makeBooking(safari, { timeSlotId: slot.id, endDate: null });
    const res = await admin.delete(`/api/v1/admin/slots/${slot.id}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SLOT_HAS_BOOKINGS');
    expect((await admin.patch(`/api/v1/admin/slots/${slot.id}`, { active: false })).status).toBe(200); // deactivate instead

    const free = (await admin.post(items(safari, 'slots'), { startTime: '15:00' })).body.slot;
    expect((await admin.delete(`/api/v1/admin/slots/${free.id}`)).status).toBe(204);
  });

  it('a time held by a deactivated slot with bookings → 409 SLOT_TIME_TAKEN', async () => {
    const booked = (await admin.post(items(safari, 'slots'), { startTime: '19:00' })).body.slot;
    await makeBooking(safari, { timeSlotId: booked.id, endDate: null });
    await admin.patch(`/api/v1/admin/slots/${booked.id}`, { active: false });

    const again = await admin.post(items(safari, 'slots'), { startTime: '19:00' });
    expect(again.status).toBe(409);
    expect(again.body.error).toMatchObject({ code: 'SLOT_TIME_TAKEN', message: expect.stringMatching(/reactivate/i) });
    const other = (await admin.post(items(safari, 'slots'), { startTime: '15:00' })).body.slot;
    expect((await admin.patch(`/api/v1/admin/slots/${other.id}`, { startTime: '19:00' })).body.error.code).toBe('SLOT_TIME_TAKEN');

    expect((await admin.patch(`/api/v1/admin/slots/${booked.id}`, { active: true })).status).toBe(200); // the way out
    // A deactivated slot nobody booked does not hold its time.
    await admin.patch(`/api/v1/admin/slots/${other.id}`, { active: false });
    expect((await admin.post(items(safari, 'slots'), { startTime: '15:00' })).status).toBe(201);
  });

  it('the start time of a booked slot cannot change → 409 SLOT_HAS_BOOKINGS', async () => {
    const slot = (await admin.post(items(safari, 'slots'), { startTime: '19:00' })).body.slot;
    await makeBooking(safari, { timeSlotId: slot.id, endDate: null });
    const res = await admin.patch(`/api/v1/admin/slots/${slot.id}`, { startTime: '18:00' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SLOT_HAS_BOOKINGS');
    // A form that sends the same time back may still change the rest.
    expect((await admin.patch(`/api/v1/admin/slots/${slot.id}`, { startTime: '19:00', label: lt('Sunset') })).status).toBe(200);
  });

  it('two identical slots sent at the same moment: one is refused', async () => {
    const create = () => admin.post(items(safari, 'slots'), { startTime: '19:00' }).then((res) => res.status);
    // The item's row is held until both requests wait for it, so they meet every time.
    let results;
    await prisma.$transaction(async (tx) => {
      await lockRow(safari.id, tx);
      results = Promise.all([create(), create()]);
      await vi.waitFor(async () => expect(await waiting()).toBe(2), { timeout: 4000 });
    });
    expect((await results).sort()).toEqual([201, 409]);
  });
});

describe('price rules', () => {
  const august = { startDate: '2027-08-01', endDate: '2027-09-01', price: 1100, label: 'August' };

  it('a period price is never 0', async () => {
    expect((await admin.post(items(apartment, 'price-rules'), { ...august, price: 0 })).status).toBe(400);
  });

  it('adds a period price and lists rules by date', async () => {
    const created = await admin.post(items(apartment, 'price-rules'), august);
    expect(created.status).toBe(201);
    expect(created.body.priceRule).toMatchObject({ startDate: '2027-08-01', endDate: '2027-09-01', price: '1100.00', label: 'August' });
    await admin.post(items(apartment, 'price-rules'), { startDate: '2027-07-01', endDate: '2027-08-01', price: 900 }); // touching, not overlapping
    expect((await admin.get(items(apartment, 'price-rules'))).body.data.map((rule) => rule.startDate)).toEqual(['2027-07-01', '2027-08-01']);
  });

  it('PRICE_RULE_OVERLAP', async () => {
    await admin.post(items(apartment, 'price-rules'), august);
    const res = await admin.post(items(apartment, 'price-rules'), { startDate: '2027-08-31', endDate: '2027-09-10', price: 1000 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PRICE_RULE_OVERLAP');
    // Another item's rules do not matter.
    expect((await admin.post(items(room, 'price-rules'), august)).status).toBe(201);
  });

  it('an edit is checked against the other rules, not itself', async () => {
    const rule = (await admin.post(items(apartment, 'price-rules'), august)).body.priceRule;
    expect((await admin.patch(`/api/v1/admin/price-rules/${rule.id}`, { endDate: '2027-08-20' })).status).toBe(200);
    await admin.post(items(apartment, 'price-rules'), { startDate: '2027-08-25', endDate: '2027-09-05', price: 1000 });
    expect((await admin.patch(`/api/v1/admin/price-rules/${rule.id}`, { endDate: '2027-08-26' })).body.error.code).toBe('PRICE_RULE_OVERLAP');
    expect((await admin.patch(`/api/v1/admin/price-rules/${rule.id}`, { startDate: '2027-08-21' })).status).toBe(400); // start after end
  });

  it('two overlapping rules sent at the same moment: one is refused', async () => {
    const results = await Promise.all([
      admin.post(items(apartment, 'price-rules'), august).then((res) => res),
      admin.post(items(apartment, 'price-rules'), { ...august, startDate: '2027-08-15' }).then((res) => res),
    ]);
    expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
  });

  it('price rules only on nightly items (rooms and apartments)', async () => {
    const res = await admin.post(items(safari, 'price-rules'), august);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('WRONG_BOOKING_MODE');
  });
});

describe('availability blocks', () => {
  it('blocks rooms for a date range, up to the stock', async () => {
    const created = await admin.post(items(room, 'blocks'), { startDate: '2027-08-08', endDate: '2027-08-10', quantity: 5, note: 'Sold offline' });
    expect(created.status).toBe(201);
    expect(created.body.block).toMatchObject({ startDate: '2027-08-08', endDate: '2027-08-10', quantity: 5, note: 'Sold offline' });

    const tooMany = await admin.post(items(room, 'blocks'), { startDate: '2027-08-08', endDate: '2027-08-10', quantity: 6 });
    expect(tooMany.status).toBe(422);
    expect(tooMany.body.error.code).toBe('BLOCK_EXCEEDS_STOCK');
    expect((await admin.patch(`/api/v1/admin/blocks/${created.body.block.id}`, { quantity: 6 })).body.error.code).toBe('BLOCK_EXCEEDS_STOCK');
    expect((await admin.delete(`/api/v1/admin/blocks/${created.body.block.id}`)).status).toBe(204);
  });

  it('refuses to block units that are already booked', async () => {
    await makeBooking(room, { status: 'CONFIRMED', quantity: 2 }); // 8 to 10 August
    const block = (body) => admin.post(items(room, 'blocks'), { startDate: '2027-08-09', endDate: '2027-08-12', ...body });
    const refused = await block({ quantity: 4 });
    expect(refused.status).toBe(409);
    expect(refused.body.error).toMatchObject({ code: 'BLOCK_OVER_BOOKINGS', details: { available: 3 } });
    const saved = (await block({ quantity: 3 })).body.block;
    const edit = (body) => admin.patch(`/api/v1/admin/blocks/${saved.id}`, body);
    expect((await edit({ quantity: 4 })).status).toBe(409);
    expect((await edit({ startDate: '2027-08-10', quantity: 5 })).status).toBe(200); // the check-out day is free
    expect((await edit({ note: 'Repairs' })).status).toBe(200);
  });

  it('a block waits for a booking being made', async () => {
    let saving;
    await prisma.$transaction(async (tx) => {
      await lockRow(apartment.id, tx);
      saving = Promise.resolve(admin.post(items(apartment, 'blocks'), { startDate: '2027-08-08', endDate: '2027-08-10' }));
      await vi.waitFor(async () => expect(await waiting()).toBe(1), { timeout: 4000 });
      await tx.booking.create({
        data: { reference: 'PX-RACE', itemId: apartment.id, status: 'CONFIRMED', startDate: new Date('2027-08-08'), endDate: new Date('2027-08-10'), customerName: 'A', customerPhone: '+201000000000', itemSnapshot: {}, priceBreakdown: {}, totalPrice: '1' },
      });
    });
    expect((await saving).status).toBe(409);
  });

  it('an apartment block covers its one unit; activities take no blocks', async () => {
    expect((await admin.post(items(apartment, 'blocks'), { startDate: '2027-08-08', endDate: '2027-08-09' })).body.block.quantity).toBe(1);
    expect((await admin.post(items(safari, 'blocks'), { startDate: '2027-08-08', endDate: '2027-08-09' })).status).toBe(422);
  });
});
