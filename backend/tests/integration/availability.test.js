import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma, resetData } from '../setup/db.js';
import { lt, makeBooking, makeCategory, makeItem } from '../setup/fixtures.js';

const day = (value) => new Date(`${value}T00:00:00Z`);
const minutes = (count) => new Date(Date.now() + count * 60_000);
let app;
let apartments;

beforeEach(async () => {
  await resetData();
  app = createApp();
  apartments = await makeCategory({ slug: 'apartments', bookingMode: 'UNIT' });
});
afterAll(() => prisma.$disconnect());

const nights = async (slug, from = '2027-08-08', to = '2027-08-11') => {
  const res = await request(app).get(`/api/v1/items/${slug}/availability?from=${from}&to=${to}`);
  expect(res.status).toBe(200);
  return res.body.data.map((night) => night.available);
};
// makeBooking books 8 to 10 August 2027.

describe('GET /items/:slug/availability', () => {
  it('unit with overlapping confirmed booking → 0', async () => {
    const flat = await makeItem(apartments, { slug: 'flat' });
    await makeBooking(flat, { status: 'CONFIRMED' });
    const res = await request(app).get('/api/v1/items/flat/availability?from=2027-08-08&to=2027-08-11');
    expect(res.body.data).toEqual([
      { date: '2027-08-08', available: 0 },
      { date: '2027-08-09', available: 0 },
      { date: '2027-08-10', available: 1 },
    ]);
  });

  it('expired pending hold does not count', async () => {
    const flat = await makeItem(apartments, { slug: 'flat' });
    const booking = await makeBooking(flat, { status: 'PENDING', holdExpiresAt: minutes(30) });
    expect(await nights('flat')).toEqual([0, 0, 1]);
    await prisma.booking.update({ where: { id: booking.id }, data: { holdExpiresAt: minutes(-1) } });
    expect(await nights('flat')).toEqual([1, 1, 1]);
  });

  it('cancelled does not count', async () => {
    const flat = await makeItem(apartments, { slug: 'flat' });
    for (const status of ['CANCELLED', 'EXPIRED', 'NO_SHOW']) await makeBooking(flat, { status });
    expect(await nights('flat')).toEqual([1, 1, 1]);
    await makeBooking(flat, { status: 'COMPLETED' });
    expect(await nights('flat')).toEqual([0, 0, 1]);
  });

  it('blocks, seasons and another item’s bookings', async () => {
    const flat = await makeItem(apartments, { slug: 'flat', availableTo: day('2027-08-10') });
    await makeBooking(await makeItem(apartments), { status: 'CONFIRMED' });
    await prisma.availabilityBlock.create({ data: { itemId: flat.id, startDate: day('2027-08-09'), endDate: day('2027-08-12') } });
    expect(await nights('flat')).toEqual([1, 0, 0]);
  });

  it('shows past days as taken', async () => {
    await makeItem(apartments, { slug: 'flat' });
    expect(await nights('flat', '2024-01-01', '2024-01-03')).toEqual([0, 0]);
  });

  it('activities show the places left in each time slot', async () => {
    const safari = await makeCategory({ bookingMode: 'ACTIVITY' });
    const trip = await makeItem(safari, { slug: 'trip', priceUnit: 'PER_PERSON', capacity: 10 });
    const noon = await prisma.timeSlot.create({ data: { itemId: trip.id, startTime: '12:00' } });
    const sunset = await prisma.timeSlot.create({ data: { itemId: trip.id, startTime: '17:00' } });
    await makeBooking(trip, { status: 'CONFIRMED', endDate: null, timeSlotId: sunset.id, adults: 2, children: 1, quantity: 3 });

    const res = await request(app).get('/api/v1/items/trip/availability?from=2027-08-08&to=2027-08-10');
    expect(res.body.data).toEqual([
      { date: '2027-08-08', available: 17, slots: [{ id: noon.id, startTime: '12:00', available: 10 }, { id: sunset.id, startTime: '17:00', available: 7 }] },
      { date: '2027-08-09', available: 20, slots: [{ id: noon.id, startTime: '12:00', available: 10 }, { id: sunset.id, startTime: '17:00', available: 10 }] },
    ]);
  });

  it('vehicles have no limit (null)', async () => {
    const cars = await makeCategory({ bookingMode: 'ROUTE' });
    await makeItem(cars, { slug: 'taxi', basePrice: null, priceUnit: 'PER_VEHICLE' });
    expect(await nights('taxi')).toEqual([null, null, null]);
  });

  it('refuses bad ranges and hidden items', async () => {
    await makeItem(apartments, { slug: 'flat' });
    await makeItem(apartments, { slug: 'hidden', active: false });
    const status = async (path) => (await request(app).get(`/api/v1/items/${path}`)).status;
    expect(await status('flat/availability')).toBe(400);
    expect(await status('flat/availability?from=2027-08-10&to=2027-08-10')).toBe(400);
    expect(await status('flat/availability?from=2027-01-01&to=2027-05-02')).toBe(400); // 121 nights
    expect(await status('flat/availability?from=2027-01-01&to=2027-05-01')).toBe(200);
    expect(await status('flat/availability?from=0000-01-01&to=0000-01-02')).toBe(400);
    expect(await status('flat/availability?from=2027-02-30&to=2027-03-02')).toBe(400);
    expect(await status('fl%00at/availability?from=2027-08-08&to=2027-08-09')).toBe(400);
    expect(await status('hidden/availability?from=2027-08-08&to=2027-08-09')).toBe(404);
  });
});

describe('category page with dates and guests', () => {
  const slugs = async (query) => {
    const res = await request(app).get(`/api/v1/categories/${query}`);
    expect(res.status).toBe(200);
    return [res.body.items.data.map((item) => item.slug), res.body.items.meta.total];
  };

  it('keeps only apartments free for the whole stay and big enough', async () => {
    const details = (maxGuests) => ({ details: { maxGuests } });
    await makeItem(apartments, { slug: 'free', sortOrder: 1, ...details(4) });
    const booked = await makeItem(apartments, { slug: 'booked', sortOrder: 2, ...details(6) });
    await makeItem(apartments, { slug: 'long-stays', sortOrder: 3, minNights: 5, ...details(4) });
    await makeItem(apartments, { slug: 'small', sortOrder: 4, ...details(2) });
    await makeBooking(booked, { status: 'CONFIRMED' });

    expect(await slugs('apartments?from=2027-08-09&to=2027-08-12')).toEqual([['free', 'small'], 2]);
    expect(await slugs('apartments?from=2027-08-10&to=2027-08-12&guests=4')).toEqual([['free', 'booked'], 2]);
    expect(await slugs('apartments?guests=5')).toEqual([['booked'], 1]);
    expect(await slugs('apartments')).toEqual([['free', 'booked', 'long-stays', 'small'], 4]);
  });

  it('counts guests over every free room of a type', async () => {
    const rooms = await makeCategory({ slug: 'hotels', bookingMode: 'STOCK' });
    const double = await makeItem(rooms, { slug: 'double', stockQuantity: 3, details: { maxGuests: 2 } });
    await makeBooking(double, { status: 'CONFIRMED', quantity: 1 });
    expect(await slugs('hotels?from=2027-08-08&to=2027-08-10&guests=4')).toEqual([['double'], 1]);
    expect(await slugs('hotels?from=2027-08-08&to=2027-08-10&guests=5')).toEqual([[], 0]);
  });

  it('keeps activities in season, and items without a price when minPrice is 0', async () => {
    const trips = await makeCategory({ slug: 'trips', bookingMode: 'ACTIVITY' });
    await makeItem(trips, { slug: 'summer', name: lt('Summer'), priceUnit: 'PER_PERSON', availableFrom: day('2027-06-01'), availableTo: day('2027-09-01') });
    await makeItem(trips, { slug: 'on-request', basePrice: null, priceUnit: 'PER_PERSON', sortOrder: 1 });
    expect(await slugs('trips?from=2027-08-31&to=2027-09-05')).toEqual([['summer', 'on-request'], 2]);
    expect(await slugs('trips?from=2027-09-01&to=2027-09-05')).toEqual([['on-request'], 1]);
    expect(await slugs('trips?minPrice=0')).toEqual([['summer', 'on-request'], 2]);
  });
});
