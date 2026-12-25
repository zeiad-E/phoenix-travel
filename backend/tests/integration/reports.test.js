import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { addDays, cairoToday, parseDateOnly } from '../../src/utils/dates.js';
import { prisma, resetData } from '../setup/db.js';
import { createAdmin, login, lt, makeBooking, makeCategory, makeHotel, makeItem } from '../setup/fixtures.js';

const COUNTERS = '/api/v1/admin/dashboard/counters';
const SUMMARY = '/api/v1/admin/reports/summary';
const CSV = '/api/v1/admin/reports/bookings.csv';
const AUGUST = 'from=2027-08-01&to=2027-08-31';

let app;
let session;
let apartments;
let safari;
let flat;
let trip;

beforeEach(async () => {
  await resetData();
  app = createApp();
  await createAdmin('owner');
  session = await login(app, 'owner');
  apartments = await makeCategory({ slug: 'apartments', bookingMode: 'UNIT', sortOrder: 1 });
  safari = await makeCategory({ slug: 'safari', bookingMode: 'ACTIVITY', sortOrder: 2 });
  flat = await makeItem(apartments, { slug: 'panorama-502', name: lt('Panorama 502', 'بانوراما 502') });
  trip = await makeItem(safari, { slug: 'desert-day', priceUnit: 'PER_PERSON' });
});
afterAll(() => prisma.$disconnect());

const get = (path) => request(app).get(path).set('Cookie', session.accessCookie);

// A stay in the flat: [start, end).
const stay = (start, end, overrides = {}) =>
  makeBooking(flat, { status: 'CONFIRMED', startDate: parseDateOnly(start), endDate: parseDateOnly(end), ...overrides });
// A one-day trip.
const outing = (day, overrides = {}) => makeBooking(trip, { status: 'CONFIRMED', startDate: parseDateOnly(day), endDate: null, ...overrides });

const review = (overrides) => prisma.review.create({ data: { name: 'Anna', country: 'IT', rating: 5, comment: 'Lovely', ...overrides } });

describe('access', () => {
  it.each([COUNTERS, SUMMARY, CSV])('401 without sign-in: %s', async (path) => {
    const res = await request(app).get(path);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});

describe('dashboard counters', () => {
  it('are all 0 with no data', async () => {
    const res = await get(COUNTERS);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ pendingBookings: 0, pendingReviews: 0, todayStarts: 0, upcoming7Days: 0 });
  });

  it('counters reflect data', async () => {
    const today = cairoToday();
    const inOneHour = new Date(Date.now() + 3600_000);
    const oneMinuteAgo = new Date(Date.now() - 60_000);

    await outing(today, { status: 'PENDING', holdExpiresAt: inOneHour });
    await outing(today, { status: 'PENDING', holdExpiresAt: null });
    await outing(today, { status: 'PENDING', holdExpiresAt: oneMinuteAgo }); // the hold ran out

    await outing(addDays(today, -1));
    await outing(today);
    await outing(today);
    await outing(today, { status: 'CANCELLED' });
    await outing(addDays(today, 1));
    await outing(addDays(today, 7));
    await outing(addDays(today, 7), { status: 'EXPIRED' });
    await outing(addDays(today, 8));

    await review({ status: 'PENDING' });
    await review({ status: 'APPROVED' });
    await review({ status: 'REJECTED' });

    expect((await get(COUNTERS)).body).toEqual({ pendingBookings: 2, pendingReviews: 1, todayStarts: 2, upcoming7Days: 2 });
  });
});

describe('report period', () => {
  it('is the current Cairo month by default', async () => {
    const res = await get(SUMMARY);
    expect(res.status).toBe(200);
    const month = cairoToday().slice(0, 7);
    const { from, to } = res.body.period;
    expect(from).toBe(`${month}-01`);
    expect(to.slice(0, 7)).toBe(month);
    expect(addDays(to, 1).slice(8)).toBe('01'); // the last day of the month
  });

  it('includes both the first and the last day', async () => {
    await outing('2027-07-31');
    await outing('2027-08-01');
    await outing('2027-08-31');
    await outing('2027-09-01');
    expect((await get(`${SUMMARY}?${AUGUST}`)).body.bookingsByStatus.CONFIRMED).toBe(2);
    expect((await get(`${SUMMARY}?from=2027-08-31&to=2027-08-31`)).body.bookingsByStatus.CONFIRMED).toBe(1);
  });

  it('may be 366 days long, no more', async () => {
    expect((await get(`${SUMMARY}?from=2027-01-01&to=2028-01-01`)).status).toBe(200);
    expect((await get(`${SUMMARY}?from=2027-01-01&to=2028-01-02`)).status).toBe(400);
  });

  it.each([
    ['from after to', 'from=2027-08-31&to=2027-08-01', 'query.to'],
    ['only from', 'from=2027-08-01', 'query.to'],
    ['only to', 'to=2027-08-01', 'query.from'],
    ['not a real date', 'from=2027-02-30&to=2027-03-01', 'query.from'],
  ])('400 for %s, on both reports', async (_name, query, path) => {
    for (const url of [SUMMARY, CSV]) {
      const res = await get(`${url}?${query}`);
      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({ code: 'VALIDATION_FAILED', details: [{ path }] });
    }
  });
});

describe('reports summary', () => {
  it('with no bookings, gives zeros and empty lists', async () => {
    const res = await get(`${SUMMARY}?${AUGUST}`);
    expect(res.body).toEqual({
      period: { from: '2027-08-01', to: '2027-08-31' },
      bookingsByStatus: { PENDING: 0, CONFIRMED: 0, COMPLETED: 0, CANCELLED: 0, NO_SHOW: 0, EXPIRED: 0 },
      bookingsByCategory: [],
      revenueByCategory: [],
      revenueByMonth: [{ month: '2027-08', bookings: 0, revenue: '0.00' }],
      revenueByPaymentMethod: [],
      occupancy: [{ itemId: flat.id, name: flat.name, hotelName: null, bookedNights: 0, availableNights: 31, rate: 0 }],
      topItems: [],
      nationalities: [],
      reviews: { average: null, pending: 0 },
    });
  });

  it('revenue counts confirmed and completed only', async () => {
    await stay('2027-08-01', '2027-08-03', { totalPrice: '1000.10' });
    await stay('2027-08-05', '2027-08-06', { totalPrice: '500.20', status: 'COMPLETED' });
    await outing('2027-09-10', { totalPrice: '300.00' });
    for (const status of ['PENDING', 'CANCELLED', 'NO_SHOW', 'EXPIRED']) await outing('2027-08-10', { status, totalPrice: '9999.00' });

    const { body } = await get(`${SUMMARY}?from=2027-08-01&to=2027-10-31`);
    expect(body.bookingsByStatus).toEqual({ PENDING: 1, CONFIRMED: 2, COMPLETED: 1, CANCELLED: 1, NO_SHOW: 1, EXPIRED: 1 });
    expect(body.bookingsByCategory).toEqual([
      { categoryId: apartments.id, slug: 'apartments', name: apartments.name, count: 2 },
      { categoryId: safari.id, slug: 'safari', name: safari.name, count: 5 },
    ]);
    expect(body.revenueByCategory).toEqual([
      { categoryId: apartments.id, slug: 'apartments', name: apartments.name, revenue: '1500.30' },
      { categoryId: safari.id, slug: 'safari', name: safari.name, revenue: '300.00' },
    ]);
    expect(body.revenueByMonth).toEqual([
      { month: '2027-08', bookings: 2, revenue: '1500.30' },
      { month: '2027-09', bookings: 1, revenue: '300.00' },
      { month: '2027-10', bookings: 0, revenue: '0.00' },
    ]);
    expect(body.revenueByPaymentMethod).toEqual([{ paymentMethod: 'CASH', revenue: '1800.30' }]);
  });

  it('top items and nationalities count sold bookings, most first', async () => {
    await stay('2027-08-01', '2027-08-03', { nationality: 'IT', totalPrice: '5000.00' });
    await outing('2027-08-02', { nationality: 'EG' });
    await outing('2027-08-03', { nationality: 'EG', status: 'COMPLETED' });
    await outing('2027-08-04');
    await outing('2027-08-05', { nationality: 'DE', status: 'CANCELLED' });

    const { body } = await get(`${SUMMARY}?${AUGUST}`);
    expect(body.topItems).toEqual([
      { itemId: trip.id, name: trip.name, hotelName: null, bookings: 3, revenue: '3000.00' },
      { itemId: flat.id, name: flat.name, hotelName: null, bookings: 1, revenue: '5000.00' },
    ]);
    expect(body.nationalities).toHaveLength(3);
    expect(body.nationalities[0]).toEqual({ nationality: 'EG', count: 2 });
    expect(body.nationalities).toContainEqual({ nationality: 'IT', count: 1 });
    expect(body.nationalities).toContainEqual({ nationality: null, count: 1 }); // not given
  });

  it('reviews: average of the approved ones, and how many wait', async () => {
    await review({ status: 'APPROVED', rating: 5 });
    await review({ status: 'APPROVED', rating: 4 });
    await review({ status: 'APPROVED', rating: 4 });
    await review({ status: 'PENDING', rating: 1 });
    await review({ status: 'REJECTED', rating: 1 });
    expect((await get(`${SUMMARY}?${AUGUST}`)).body.reviews).toEqual({ average: 4.33, pending: 1 });
  });
});

describe('occupancy', () => {
  const occupancyOf = async (item, query = AUGUST) => (await get(`${SUMMARY}?${query}`)).body.occupancy.find((row) => row.itemId === item.id);

  it('occupancy rate for apartment', async () => {
    await stay('2027-08-02', '2027-08-05'); // 3 nights
    await stay('2027-08-05', '2027-08-08', { status: 'COMPLETED' }); // 3 nights
    await stay('2027-08-10', '2027-08-20', { status: 'PENDING' });
    await stay('2027-08-20', '2027-08-25', { status: 'CANCELLED' });
    expect(await occupancyOf(flat, 'from=2027-08-01&to=2027-08-10')).toEqual({
      itemId: flat.id,
      name: { en: 'Panorama 502', ar: 'بانوراما 502' },
      hotelName: null,
      bookedNights: 6,
      availableNights: 10,
      rate: 0.6,
    });
  });

  it("a stay crossing the period's edge counts only its nights inside", async () => {
    await stay('2027-07-30', '2027-08-03'); // nights of 1 and 2 August
    await stay('2027-08-31', '2027-09-05'); // the night of 31 August
    await stay('2027-07-20', '2027-08-01'); // checks out on the first day: no night inside
    await stay('2027-09-01', '2027-09-02'); // starts the day after
    expect(await occupancyOf(flat)).toMatchObject({ bookedNights: 3, availableNights: 31, rate: 0.0968 });
  });

  it('a stay longer than the whole period fills it, no more', async () => {
    await stay('2027-07-01', '2027-10-01');
    expect(await occupancyOf(flat)).toMatchObject({ bookedNights: 31, availableNights: 31, rate: 1 });
  });

  it('hotel rooms count by quantity and stock', async () => {
    const hotels = await makeCategory({ slug: 'hotels', bookingMode: 'STOCK' });
    const double = await makeItem(hotels, { stockQuantity: 5 });
    await makeBooking(double, { status: 'CONFIRMED', quantity: 2, startDate: parseDateOnly('2027-08-01'), endDate: parseDateOnly('2027-08-04') });
    expect(await occupancyOf(double, 'from=2027-08-01&to=2027-08-10')).toMatchObject({ bookedNights: 6, availableNights: 50, rate: 0.12 });
  });

  it('only nights inside availableFrom / availableTo are available', async () => {
    const summer = await makeItem(apartments, { availableFrom: parseDateOnly('2027-08-11'), availableTo: parseDateOnly('2027-08-21') });
    const closed = await makeItem(apartments, { availableFrom: parseDateOnly('2028-01-01') });
    expect(await occupancyOf(summer)).toMatchObject({ availableNights: 10, rate: 0 });
    expect(await occupancyOf(closed)).toMatchObject({ availableNights: 0, rate: 0 });
  });

  it('lists nightly items only, and an archived one only if it had stays', async () => {
    const soldOld = await makeItem(apartments, { archivedAt: new Date() });
    await makeBooking(soldOld, { status: 'COMPLETED' });
    await makeItem(apartments, { archivedAt: new Date() });
    const { body } = await get(`${SUMMARY}?${AUGUST}`);
    expect(body.occupancy.map((row) => row.itemId).sort()).toEqual([flat.id, soldOld.id].sort());
  });
});

describe('bookings csv', () => {
  // The file's bytes: supertest would otherwise decode them, and might drop the BOM.
  const download = (query) =>
    get(`${CSV}?${query}`)
      .buffer(true)
      .parse((res, done) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      });

  it('csv has BOM and header row', async () => {
    const res = await download(AUGUST);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toBe('attachment; filename=bookings_2027-08-01_2027-08-31.csv');
    expect([...res.body.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(res.body.subarray(3).toString('utf8')).toBe(
      'Reference,Status,Source,Start date,End date,Category,Item (English),Item (Arabic),Hotel,Time slot,Route,Round trip,Pickup time,Pickup address,Quantity,Adults,Children,' +
        'Customer,Phone,Phone has WhatsApp,Email,Nationality,Notes,Total (EGP),Deposit (EGP),Deposit received,' +
        'Payment method,Payment status,Booked on\r\n',
    );
  });

  it('one row per booking, by start date', async () => {
    await outing('2027-08-20', { reference: 'PX-2027-00002', status: 'CANCELLED' });
    await stay('2027-08-08', '2027-08-10', {
      reference: 'PX-2027-00001',
      customerName: 'منى أحمد',
      customerEmail: 'mona@example.com',
      nationality: 'EG',
      notes: 'Sea view, please',
      totalPrice: '1250.5',
      depositAmount: '100',
      depositReceived: true,
      createdAt: new Date('2027-08-01T22:30:00Z'), // 2 August in Cairo
    });
    await stay('2027-09-01', '2027-09-02');

    const lines = (await download(AUGUST)).body.toString('utf8').trimEnd().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe(
      "PX-2027-00001,CONFIRMED,WEBSITE,2027-08-08,2027-08-10,apartments,Panorama 502,بانوراما 502,,,,,,,1,1,0,منى أحمد,'+201000000000,yes," +
        'mona@example.com,EG,"Sea view, please",1250.50,100.00,yes,CASH,UNPAID,2027-08-02',
    );
    expect(lines[2]).toMatch(/^PX-2027-00002,CANCELLED,WEBSITE,2027-08-20,,safari,/);
  });

  it('shows the item name as it was booked, even after a rename', async () => {
    await stay('2027-08-08', '2027-08-10', { itemSnapshot: { name: { en: 'Old name', ar: 'اسم قديم' } } });
    expect((await download(AUGUST)).body.toString('utf8')).toContain(',Old name,اسم قديم,');
  });

  it('filters by status', async () => {
    await stay('2027-08-08', '2027-08-10');
    await outing('2027-08-09', { status: 'CANCELLED' });
    const text = (await download(`${AUGUST}&status=CANCELLED`)).body.toString('utf8');
    expect(text).toContain(',CANCELLED,');
    expect(text).not.toContain(',CONFIRMED,');
    expect((await get(`${CSV}?${AUGUST}&status=LOST`)).status).toBe(400);
  });

  it('neutralises formulas typed by customers', async () => {
    await stay('2027-08-08', '2027-08-10', { customerName: '=HYPERLINK("http://evil.example","Click")', notes: '@SUM(A1:A9)' });
    const text = (await download(AUGUST)).body.toString('utf8');
    expect(text).toContain(`,"'=HYPERLINK(""http://evil.example"",""Click"")",`);
    expect(text).toContain(",'@SUM(A1:A9),");
  });
});

describe('rooms with the same name in two hotels', () => {
  it('are told apart by hotel in the summary and the csv', async () => {
    const rooms = await makeCategory({ slug: 'same-name-rooms', bookingMode: 'STOCK' });
    for (const hotel of ['Beach Resort', 'City Inn']) {
      const { id: hotelId, name } = await makeHotel({ name: lt(hotel) });
      const room = await makeItem(rooms, { hotelId, name: lt('Double') });
      await makeBooking(room, { status: 'CONFIRMED', itemSnapshot: { name: room.name, hotelName: name, categorySlug: 'same-name-rooms' } });
    }
    const { body } = await get(`${SUMMARY}?${AUGUST}`);
    for (const rows of [body.occupancy, body.topItems]) {
      const names = rows.filter((row) => row.name.en === 'Double').map((row) => row.hotelName.en);
      expect(names.sort()).toEqual(['Beach Resort', 'City Inn']);
    }
    const lines = (await get(`${CSV}?${AUGUST}`)).text.split('\r\n');
    const column = lines[0].split(',').indexOf('Hotel');
    expect(lines.slice(1, 3).map((line) => line.split(',')[column]).sort()).toEqual(['Beach Resort', 'City Inn']);
  });

  it('the csv says which route or time was booked', async () => {
    const cars = await makeCategory({ bookingMode: 'ROUTE' });
    const taxi = await makeItem(cars, { basePrice: null, priceUnit: 'PER_VEHICLE' });
    await makeBooking(taxi, {
      endDate: null,
      roundTrip: true,
      pickupAddress: 'Corniche',
      pickupTime: '09:30',
      itemSnapshot: { name: taxi.name, route: { from: lt('Matrouh'), to: lt('Agiba') } },
    });
    const { text } = await get(`${CSV}?${AUGUST}`);
    expect(text).toContain('Matrouh → Agiba,yes,09:30,Corniche');
  });
});
