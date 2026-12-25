import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createBooking, expireStaleHolds, getQuote } from '../../src/services/booking.service.js';
import { getPublicCalendar } from '../../src/services/availability.service.js';
import { cairoToday } from '../../src/utils/dates.js';
import { prisma, resetData } from '../setup/db.js';
import { lt, makeBooking, makeCategory, makeHotel, makeItem } from '../setup/fixtures.js';

const HOUR = 60 * 60 * 1000;
const day = (value) => new Date(`${value}T00:00:00Z`);
let app;
let apartments;
let flat;

beforeEach(async () => {
  await resetData();
  app = createApp();
  await prisma.setting.create({ data: { key: 'contact.whatsapp', value: '+201112404347' } });
  apartments = await makeCategory({ slug: 'apartments', bookingMode: 'UNIT', depositType: 'FIXED', depositValue: '500.00' });
  flat = await makeItem(apartments, { slug: 'flat', name: lt('Sea Flat', 'شقة البحر'), basePrice: '600.00', details: { maxGuests: 4 } });
});
afterAll(() => prisma.$disconnect());

const customer = { customerName: 'Mona Adel', customerPhone: '+20 100 123 4567', acceptTerms: true };
const stay = (overrides = {}) => ({ itemId: flat.id, startDate: '2027-08-08', endDate: '2027-08-10', adults: 2, ...customer, ...overrides });
const book = (body, path = '') => request(app).post(`/api/v1/bookings${path}`).send(body);
const error = (res) => [res.status, res.body.error?.code];

describe('POST /bookings', () => {
  it('creates PENDING booking with reference PX-YYYY-00001', async () => {
    const before = Date.now();
    const res = await book(stay({ customerEmail: '', nationality: 'eg', notes: 'Late arrival' }), '?lang=ar');
    expect(res.status).toBe(201);
    const year = cairoToday().slice(0, 4);
    expect(res.body).toEqual({
      booking: {
        reference: `PX-${year}-00001`,
        status: 'PENDING',
        total: '1200.00',
        deposit: '500.00',
        currency: 'EGP',
        holdExpiresAt: expect.any(String),
        whatsappUrl: expect.stringContaining('https://wa.me/201112404347?text='),
      },
      payment: { type: 'none' },
    });
    expect(decodeURIComponent(res.body.booking.whatsappUrl)).toContain(`PX-${year}-00001`);
    const hold = new Date(res.body.booking.holdExpiresAt) - before;
    expect(hold).toBeGreaterThanOrEqual(24 * HOUR);
    expect(hold).toBeLessThan(24 * HOUR + 60_000);

    const row = await prisma.booking.findFirst();
    expect(row).toMatchObject({
      source: 'WEBSITE',
      startDate: day('2027-08-08'),
      endDate: day('2027-08-10'),
      quantity: 1,
      adults: 2,
      children: 0,
      customerPhone: '+201001234567',
      customerEmail: null,
      nationality: 'EG',
      paymentMethod: 'CASH',
      paymentStatus: 'UNPAID',
      createdByAdminId: null,
      itemSnapshot: { name: { en: 'Sea Flat', ar: 'شقة البحر' }, bookingMode: 'UNIT', categorySlug: 'apartments' },
      priceBreakdown: { total: '1200.00', deposit: '500.00' },
    });
    expect((await book(stay({ startDate: '2027-08-10', endDate: '2027-08-11' }))).body.booking.reference).toBe(`PX-${year}-00002`);
  });

  it('drops the extra 0 of a local number written after +20', async () => {
    await book(stay({ customerPhone: '+20 0100 123 4567' }));
    expect((await prisma.booking.findFirst()).customerPhone).toBe('+201001234567');
  });

  it('concurrent bookings for last unit: one 201, one 409', async () => {
    const results = await Promise.all([book(stay()), book(stay({ startDate: '2027-08-09', endDate: '2027-08-12' }))]);
    expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
    const refused = results.find((res) => res.status === 409);
    expect(refused.body.error).toMatchObject({ code: 'BOOKING_UNAVAILABLE', details: { available: 0 } });
    expect(await prisma.booking.count()).toBe(1);
  });

  it('never sells more rooms than there are, however many ask at once', async () => {
    const rooms = await makeCategory({ bookingMode: 'STOCK' });
    const hotel = await makeHotel({ name: lt('Beach Resort') });
    const double = await makeItem(rooms, { hotelId: hotel.id, stockQuantity: 5, details: { maxGuests: 2 } });
    const results = await Promise.all(Array.from({ length: 6 }, () => book(stay({ itemId: double.id, quantity: 2, adults: 2 }))));
    expect(results.map((res) => res.status).sort()).toEqual([201, 201, 409, 409, 409, 409]);
    expect(results.find((res) => res.status === 409).body.error.details).toEqual({ available: 1 });
    expect((await prisma.booking.findFirst()).itemSnapshot.hotelName.en).toBe('Beach Resort');
  });

  it('booking total unchanged after price edit', async () => {
    await book(stay());
    await prisma.item.update({ where: { id: flat.id }, data: { basePrice: '9000.00', name: lt('Renamed') } });
    const row = await prisma.booking.findFirst();
    expect(row.totalPrice.toFixed(2)).toBe('1200.00');
    expect(row.itemSnapshot.name.en).toBe('Sea Flat');
  });

  it('yacht booking → 422 BOOKING_NOT_ALLOWED', async () => {
    const yachts = await makeCategory({ bookingMode: 'INQUIRY' });
    const yacht = await makeItem(yachts, { priceUnit: 'PER_TRIP' });
    expect(error(await book(stay({ itemId: yacht.id })))).toEqual([422, 'BOOKING_NOT_ALLOWED']);
  });

  it('refuses WhatsApp-only, hidden, archived and unpriced items', async () => {
    const closed = await makeCategory({ active: false });
    for (const [category, overrides] of [
      [apartments, { whatsappOnly: true }],
      [apartments, { active: false }],
      [apartments, { archivedAt: new Date() }],
      [apartments, { basePrice: null }],
      [closed, {}],
    ]) {
      const item = await makeItem(category, overrides);
      expect(error(await book(stay({ itemId: item.id })))).toEqual([422, 'BOOKING_NOT_ALLOWED']);
    }
    expect(error(await book(stay({ itemId: 'missing' })))).toEqual([404, 'ITEM_NOT_FOUND']);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('honeypot filled → no row', async () => {
    const res = await book({ ...stay(), website: 'https://spam.example' });
    expect(res.status).toBe(201);
    expect(await prisma.booking.count()).toBe(0);
    expect((await book({ ...stay(), website: '' })).body.booking.reference).toMatch(/-00001$/);
  });

  it('checks the form', async () => {
    const paths = async (overrides) => {
      const res = await book(stay(overrides));
      expect(error(res)).toEqual([400, 'VALIDATION_FAILED']);
      return res.body.error.details.map((detail) => detail.path);
    };
    expect(await paths({ acceptTerms: false })).toEqual(['body.acceptTerms']);
    expect(await paths({ customerPhone: '01001234567' })).toEqual(['body.customerPhone']);
    expect(await paths({ customerName: 'M', customerEmail: 'nope' })).toEqual(['body.customerName', 'body.customerEmail']);
    expect(await paths({ notes: 'x'.repeat(1001) })).toEqual(['body.notes']);
    expect(await paths({ notes: 'a\0b' })).toEqual(['body.notes']);
    expect(await paths({ nationality: 'XX' })).toEqual(['body.nationality']);
    expect(await paths({ endDate: '2027-08-08' })).toEqual(['body.endDate']);
    expect(await paths({ endDate: null })).toEqual(['body.endDate']);
    expect(await paths({ startDate: '2027-02-30', endDate: '2027-03-02' })).toEqual(['body.startDate']);
    expect(await paths({ endDate: '2028-08-08' })).toEqual(['body.endDate']);
    expect(await paths({ startDate: '2024-08-08', endDate: '2024-08-10' })).toEqual(['body.startDate']);
    expect(error(await book(stay({ paymentMethod: 'PAYMOB' })))).toEqual([422, 'PAYMENT_METHOD_DISABLED']);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('allows 10 bookings an hour from one connection; mistakes do not count', async () => {
    await prisma.item.update({ where: { id: flat.id }, data: { stockQuantity: 50 } });
    for (let i = 0; i < 3; i += 1) await book(stay({ acceptTerms: false }));
    for (let i = 0; i < 10; i += 1) expect((await book(stay())).status).toBe(201);
    expect(error(await book(stay()))).toEqual([429, 'TOO_MANY_BOOKINGS']);
  });

  it('books a trip by people and a car by route', async () => {
    const safari = await makeCategory({ bookingMode: 'ACTIVITY' });
    const trip = await makeItem(safari, { priceUnit: 'PER_PERSON', basePrice: '900.00', childPrice: '600.00', capacity: 5 });
    const slot = await prisma.timeSlot.create({ data: { itemId: trip.id, startTime: '17:00' } });
    const party = { itemId: trip.id, endDate: null, adults: 2, children: 1 };
    expect(error(await book(stay(party)))).toEqual([400, 'VALIDATION_FAILED']); // no time chosen
    expect((await book(stay({ ...party, timeSlotId: slot.id }))).body.booking.total).toBe('2400.00');
    const full = await book(stay({ ...party, timeSlotId: slot.id }));
    expect(full.body.error).toMatchObject({ code: 'BOOKING_UNAVAILABLE', details: { available: 2 } });

    const cars = await makeCategory({ bookingMode: 'ROUTE' });
    const taxi = await makeItem(cars, { basePrice: null, priceUnit: 'PER_VEHICLE', details: { seats: 4 } });
    const route = await prisma.route.create({ data: { itemId: taxi.id, from: lt('Matrouh'), to: lt('Agiba'), price: '150.00', roundTripPrice: '270.00' } });
    const ride = { itemId: taxi.id, endDate: null, pickupAddress: 'Corniche', pickupTime: '09:30' };
    expect(error(await book(stay(ride)))).toEqual([400, 'VALIDATION_FAILED']); // no route chosen
    expect((await book(stay({ ...ride, routeId: route.id, roundTrip: true }))).body.booking.total).toBe('270.00');
    const row = await prisma.booking.findFirst({ where: { itemId: taxi.id } });
    expect(row).toMatchObject({ endDate: null, routeId: route.id, roundTrip: true, pickupAddress: 'Corniche', pickupTime: '09:30' });
    expect(row.itemSnapshot.route.to.en).toBe('Agiba');
  });
});

describe('time slots', () => {
  let trip;
  let slot;
  beforeEach(async () => {
    trip = await makeItem(await makeCategory({ bookingMode: 'ACTIVITY' }), { slug: 'trip', priceUnit: 'PER_PERSON', capacity: 5 });
    slot = await prisma.timeSlot.create({ data: { itemId: trip.id, startTime: '19:00' } });
  });
  const party = (overrides = {}) => stay({ itemId: trip.id, endDate: null, timeSlotId: slot.id, ...overrides });

  it('closing the only slot closes the trip, instead of selling it without a time', async () => {
    await prisma.timeSlot.update({ where: { id: slot.id }, data: { active: false } });
    expect(error(await book(party()))).toEqual([422, 'BOOKING_NOT_ALLOWED']);
    expect(error(await book(party({ timeSlotId: null })))).toEqual([422, 'BOOKING_NOT_ALLOWED']);
    const calendar = await request(app).get('/api/v1/items/trip/availability?from=2027-08-08&to=2027-08-09');
    expect(calendar.body.data).toEqual([{ date: '2027-08-08', available: 0 }]);
  });

  it('refuses a slot that is not the item’s', async () => {
    const open = await makeItem(await makeCategory({ bookingMode: 'ACTIVITY' }), { priceUnit: 'PER_PERSON' });
    expect(error(await book(party({ itemId: open.id })))).toEqual([400, 'VALIDATION_FAILED']);
  });

  it('a departure that already left today cannot be booked on the site', async () => {
    const selection = { itemId: trip.id, startDate: '2027-01-10', quantity: 1, adults: 1, children: 0, timeSlotId: slot.id, roundTrip: false };
    const at = (time) => ({ now: new Date(`2027-01-10T${time}:00Z`) }); // Cairo is 2 hours ahead
    expect((await getQuote(selection, at('16:59'))).canBook).toBe(true);
    await expect(getQuote(selection, at('17:00'))).rejects.toMatchObject({ status: 400 });
    expect((await getPublicCalendar('trip', { from: '2027-01-10', to: '2027-01-12' }, at('17:00'))).map((d) => d.available)).toEqual([0, 5]);
    const phone = { ...selection, customerName: 'Late', customerPhone: '+201001234567', phoneIsWhatsapp: true };
    expect((await createBooking(phone, { source: 'ADMIN', ...at('17:00') })).booking.reference).toMatch(/^PX-/);
  });
});

describe('POST /bookings/quote', () => {
  it('gives the price and what is free, and saves nothing', async () => {
    const { customerName: _n, customerPhone: _p, acceptTerms: _t, ...selection } = stay();
    const res = await book(selection, '/quote');
    expect(res.status).toBe(200);
    expect(res.body.quote).toMatchObject({ total: '1200.00', deposit: '500.00', currency: 'EGP', available: 1, canBook: true });
    expect(res.body.quote.lines).toHaveLength(1);
    expect(await prisma.booking.count()).toBe(0);
    await book(stay());
    expect((await book(selection, '/quote')).body.quote).toMatchObject({ total: '1200.00', available: 0, canBook: false });
  });
});

describe('holds', () => {
  it('expireStaleHolds expires only past holds', async () => {
    const now = new Date('2027-01-01T12:00:00Z');
    const past = await makeBooking(flat, { holdExpiresAt: now });
    const later = await makeBooking(flat, { holdExpiresAt: new Date(now.getTime() + 1000) });
    const confirmed = await makeBooking(flat, { status: 'CONFIRMED', holdExpiresAt: new Date(now.getTime() - HOUR) });
    expect(await expireStaleHolds(now)).toBe(1);
    const status = async ({ id }) => (await prisma.booking.findUnique({ where: { id } })).status;
    expect([await status(past), await status(later), await status(confirmed)]).toEqual(['EXPIRED', 'PENDING', 'CONFIRMED']);
  });

  it('expired hold frees the apartment for a new booking', async () => {
    expect((await book(stay())).status).toBe(201);
    expect(error(await book(stay()))).toEqual([409, 'BOOKING_UNAVAILABLE']);
    await prisma.booking.updateMany({ data: { holdExpiresAt: new Date(Date.now() - 1000) } });
    expect((await book(stay())).status).toBe(201);
  });
});
