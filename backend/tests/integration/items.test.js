import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma, resetData } from '../setup/db.js';
import { createAdmin, login, lt, makeBooking, makeCategory, makeHotel, makeImage, makeItem } from '../setup/fixtures.js';

const ADMIN = '/api/v1/admin/items';
let app;
let session;
let apartments;
let hotels;
let safari;
let transport;
let yachts;

beforeEach(async () => {
  await resetData();
  app = createApp();
  await createAdmin('owner');
  session = await login(app, 'owner');
  apartments = await makeCategory({ slug: 'apartments', bookingMode: 'UNIT', depositType: 'FIXED', depositValue: '500.00', policy: lt('Free cancellation up to 48 hours.', 'إلغاء مجاني حتى 48 ساعة.') });
  hotels = await makeCategory({ slug: 'hotels', bookingMode: 'STOCK' });
  safari = await makeCategory({ slug: 'safari', bookingMode: 'ACTIVITY' });
  transport = await makeCategory({ slug: 'transportation', bookingMode: 'ROUTE' });
  yachts = await makeCategory({ slug: 'yacht-trips', bookingMode: 'INQUIRY' });
});
afterAll(() => prisma.$disconnect());

const admin = {
  get: (path) => request(app).get(path).set('Cookie', session.accessCookie),
  post: (path, body) => request(app).post(path).set('Cookie', session.accessCookie).send(body),
  patch: (path, body) => request(app).patch(path).set('Cookie', session.accessCookie).send(body),
  delete: (path) => request(app).delete(path).set('Cookie', session.accessCookie),
};

const apartmentDetails = { rooms: 2, beds: 4, bathrooms: 1, maxGuests: 6, floor: 5, view: 'sea', amenities: ['kitchen', 'air-conditioning'] };
const newApartment = (overrides = {}) => ({
  categoryId: apartments.id,
  name: { en: 'Panorama Beach 502', ar: 'بانوراما بيتش ٥٠٢' },
  basePrice: 600,
  details: apartmentDetails,
  ...overrides,
});

describe('admin items: create and edit', () => {
  it('creates an apartment with a slug, the mode default price unit and stock 1', async () => {
    const res = await admin.post(ADMIN, newApartment({ availableFrom: '2027-06-01', availableTo: '2027-10-01', checkInTime: '09:00' }));
    expect(res.status).toBe(201);
    expect(res.body.item).toMatchObject({
      slug: 'panorama-beach-502',
      priceUnit: 'PER_NIGHT',
      basePrice: '600.00',
      stockQuantity: 1,
      availableFrom: '2027-06-01',
      availableTo: '2027-10-01',
      checkInTime: '09:00',
      details: apartmentDetails,
      category: { id: apartments.id, bookingMode: 'UNIT' },
      bookingCount: 0,
      archivedAt: null,
    });
  });

  it('UNIT item forces stockQuantity 1', async () => {
    const created = await admin.post(ADMIN, newApartment({ stockQuantity: 5 }));
    expect(created.body.item.stockQuantity).toBe(1);
    const edited = await admin.patch(`${ADMIN}/${created.body.item.id}`, { stockQuantity: 3 });
    expect(edited.body.item.stockQuantity).toBe(1);
  });

  it('details validated per mode', async () => {
    const bad = [
      newApartment({ details: { ...apartmentDetails, maxGuests: 0 } }),
      newApartment({ details: { ...apartmentDetails, view: 'mountain' } }),
      newApartment({ details: { ...apartmentDetails, seats: 4 } }), // a vehicle field on an apartment
      newApartment({ details: { beds: 4 } }), // required fields missing
      { categoryId: transport.id, name: lt('Taxi'), details: { seats: 'four', luggage: 2 } },
    ];
    for (const body of bad) {
      const res = await admin.post(ADMIN, body);
      expect(res.status, JSON.stringify(body.details)).toBe(400);
      expect(res.body.error.details.some((detail) => detail.path.startsWith('body.details'))).toBe(true);
    }
    const taxi = await admin.post(ADMIN, { categoryId: transport.id, name: lt('Taxi'), details: { seats: 4, luggage: 2 } });
    expect(taxi.status).toBe(201);
    expect(taxi.body.item).toMatchObject({ priceUnit: 'PER_VEHICLE', details: { seats: 4, luggage: 2 } });
    // A partial edit of details is checked against the mode too.
    expect((await admin.patch(`${ADMIN}/${taxi.body.item.id}`, { details: { seats: 0, luggage: 2 } })).status).toBe(400);
  });

  it('room item without hotelId in STOCK category → 400', async () => {
    const room = { categoryId: hotels.id, name: lt('Sea View Double'), basePrice: 1500, details: { maxGuests: 2, features: ['sea-view'] } };
    const res = await admin.post(ADMIN, room);
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('body.hotelId');

    const hotel = await makeHotel();
    const ok = await admin.post(ADMIN, { ...room, hotelId: hotel.id, stockQuantity: 5 });
    expect(ok.status).toBe(201);
    expect(ok.body.item).toMatchObject({ stockQuantity: 5, hotel: { id: hotel.id } });

    // and items of other modes must not have a hotel
    expect((await admin.post(ADMIN, newApartment({ hotelId: hotel.id }))).status).toBe(400);
  });

  it('rejects a price unit, capacity or category that does not fit the mode', async () => {
    const cases = [
      newApartment({ priceUnit: 'PER_PERSON' }),
      newApartment({ capacity: 10 }),
      newApartment({ availableFrom: '2027-10-01', availableTo: '2027-06-01' }),
      newApartment({ categoryId: 'no-such-category' }),
      newApartment({ depositType: 'PERCENT', depositValue: 120 }),
    ];
    for (const body of cases) expect((await admin.post(ADMIN, body)).status, JSON.stringify(body)).toBe(400);

    const created = (await admin.post(ADMIN, newApartment())).body.item;
    const other = await makeCategory({ bookingMode: 'UNIT' });
    expect((await admin.patch(`${ADMIN}/${created.id}`, { categoryId: safari.id })).status).toBe(400); // other mode
    expect((await admin.patch(`${ADMIN}/${created.id}`, { categoryId: other.id })).status).toBe(200); // same mode
  });

  it('activities take a capacity and a per-person, ticket or ride price', async () => {
    const res = await admin.post(ADMIN, {
      categoryId: safari.id,
      name: lt('Desert Safari'),
      basePrice: '900',
      childPrice: '600',
      priceUnit: 'PER_PERSON',
      capacity: 40,
      details: { durationMinutes: 300, meetingPoint: lt('Your hotel', 'الفندق') },
    });
    expect(res.status).toBe(201);
    expect(res.body.item).toMatchObject({ capacity: 40, childPrice: '600.00', priceUnit: 'PER_PERSON' });
  });

  it('a vehicle has no base price: its routes carry the prices', async () => {
    const taxi = { categoryId: transport.id, name: lt('Taxi'), details: { seats: 4, luggage: 2 } };
    const res = await admin.post(ADMIN, { ...taxi, basePrice: 100 });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('body.basePrice');
    const created = await admin.post(ADMIN, { ...taxi, basePrice: null });
    expect(created.status).toBe(201);
    expect((await admin.patch(`${ADMIN}/${created.body.item.id}`, { basePrice: 100 })).status).toBe(400);
  });

  it('a base price is above 0 or null; a child may go free', async () => {
    expect((await admin.post(ADMIN, newApartment({ basePrice: 0 }))).status).toBe(400);
    const { id } = (await admin.post(ADMIN, newApartment({ basePrice: null }))).body.item;
    expect((await admin.patch(`${ADMIN}/${id}`, { basePrice: '0.00' })).status).toBe(400);
    expect((await admin.patch(`${ADMIN}/${id}`, { basePrice: '0.01', childPrice: 0 })).body.item).toMatchObject({ basePrice: '0.01', childPrice: '0.00' });
  });

  it('lists items with filters and pages; archived ones only on request', async () => {
    for (let i = 1; i <= 3; i += 1) await makeItem(apartments, { slug: `apt-${i}`, sortOrder: i, name: lt(`Apartment ${i}`) });
    await makeItem(apartments, { slug: 'apt-old', archivedAt: new Date() });
    await makeItem(safari, { slug: 'safari-night', priceUnit: 'PER_PERSON' });

    const page = await admin.get(`${ADMIN}?categoryId=${apartments.id}&pageSize=2`);
    expect(page.body.data.map((it) => it.slug)).toEqual(['apt-1', 'apt-2']);
    expect(page.body.meta).toEqual({ page: 1, pageSize: 2, total: 3 });
    expect((await admin.get(`${ADMIN}?archived=true`)).body.data.map((it) => it.slug)).toEqual(['apt-old']);
    expect((await admin.get(`${ADMIN}?q=apartment%203`)).body.data.map((it) => it.slug)).toEqual(['apt-3']);
  });
});

describe('admin items: delete and duplicate', () => {
  it('delete item with bookings archives it', async () => {
    const item = await makeItem(apartments);
    await makeBooking(item);
    const res = await admin.delete(`${ADMIN}/${item.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ archived: true });
    const row = await prisma.item.findUnique({ where: { id: item.id } });
    expect(row.archivedAt).toBeInstanceOf(Date);
  });

  it('delete item without bookings removes it and its parts', async () => {
    const item = await makeItem(apartments);
    await prisma.priceRule.create({ data: { itemId: item.id, startDate: new Date('2027-08-01'), endDate: new Date('2027-09-01'), price: '1100.00' } });
    expect((await admin.delete(`${ADMIN}/${item.id}`)).status).toBe(204);
    expect(await prisma.item.count()).toBe(0);
    expect(await prisma.priceRule.count()).toBe(0);
  });

  it('duplicates an item with its photos, routes and prices, hidden until edited', async () => {
    const photo = await makeImage();
    const taxi = await makeItem(transport, { slug: 'taxi', priceUnit: 'PER_VEHICLE', basePrice: null, name: lt('Taxi', 'تاكسي'), details: { seats: 4, luggage: 2 } });
    await prisma.itemMedia.create({ data: { itemId: taxi.id, mediaId: photo.id, isCover: true } });
    await prisma.route.create({ data: { itemId: taxi.id, from: lt('City'), to: lt('Beach'), price: '150.00' } });

    const res = await admin.post(`${ADMIN}/${taxi.id}/duplicate`);
    expect(res.status).toBe(201);
    expect(res.body.item).toMatchObject({ slug: 'taxi-copy', active: false, featured: false, name: { en: 'Taxi (copy)', ar: 'تاكسي (نسخة)' }, details: { seats: 4, luggage: 2 } });
    expect(res.body.item.media.map((m) => m.id)).toEqual([photo.id]);
    expect(res.body.item.routes).toHaveLength(1);
    expect((await admin.post(`${ADMIN}/${taxi.id}/duplicate`)).body.item.slug).toBe('taxi-copy-2');
  });
});

describe('public item page', () => {
  it('shows the full detail payload, localized, with the category deposit and policy', async () => {
    const photo = await makeImage({ alt: lt('Living room', 'الريسبشن') });
    const item = await makeItem(apartments, {
      slug: 'panorama-502',
      name: lt('Panorama 502', 'بانوراما ٥٠٢'),
      included: { en: ['Wi-Fi'], ar: ['واي فاي'] },
      availableFrom: new Date('2027-06-01'),
      availableTo: new Date('2027-10-01'),
      details: { building: lt('Panorama Beach', 'بانوراما بيتش'), rooms: 2, beds: 4, bathrooms: 1, maxGuests: 6, amenities: ['kitchen'] },
    });
    await prisma.itemMedia.create({ data: { itemId: item.id, mediaId: photo.id, isCover: true } });
    await prisma.priceRule.createMany({
      data: [
        { itemId: item.id, startDate: new Date('2027-08-01'), endDate: new Date('2027-09-01'), price: '1100.00', label: 'August' },
        { itemId: item.id, startDate: new Date('2020-08-01'), endDate: new Date('2020-09-01'), price: '900.00' }, // over: not shown
      ],
    });

    const res = await request(app).get('/api/v1/items/panorama-502?lang=ar');
    expect(res.status).toBe(200);
    expect(res.body.item).toMatchObject({
      slug: 'panorama-502',
      name: 'بانوراما ٥٠٢',
      included: ['واي فاي'],
      availableFrom: '2027-06-01',
      availableTo: '2027-10-01',
      details: { building: 'بانوراما بيتش', maxGuests: 6, amenities: ['kitchen'] },
      category: { slug: 'apartments', bookingMode: 'UNIT' },
      deposit: { type: 'FIXED', value: '500.00' },
      policy: 'إلغاء مجاني حتى 48 ساعة.',
      bookable: true,
      priceRules: [{ startDate: '2027-08-01', endDate: '2027-09-01', price: '1100.00', label: 'August' }],
    });
    expect(res.body.item.media.map((m) => m.alt)).toEqual(['الريسبشن']);
  });

  it('an item deposit overrides the category one', async () => {
    await makeItem(apartments, { slug: 'own-deposit', depositType: 'NONE' });
    expect((await request(app).get('/api/v1/items/own-deposit')).body.item.deposit).toEqual({ type: 'NONE', value: null });
  });

  it("an item policy replaces the category's, unless it is blank", async () => {
    const policies = { own: lt('No refunds.'), empty: {}, blank: { en: '', ar: '' } };
    for (const [slug, policy] of Object.entries(policies)) await makeItem(apartments, { slug, policy });
    const shown = async (slug) => (await request(app).get(`/api/v1/items/${slug}`)).body.item.policy;
    expect(await shown('own')).toBe('No refunds.');
    expect(await shown('empty')).toBe('Free cancellation up to 48 hours.');
    expect(await shown('blank')).toBe('Free cancellation up to 48 hours.');
  });

  it('INQUIRY item bookable=false with whatsappMessage', async () => {
    await makeItem(yachts, { slug: 'yacht-day-trip', priceUnit: 'PER_PERSON', basePrice: null, name: lt('Yacht Day Trip', 'رحلة اليخت') });
    const en = await request(app).get('/api/v1/items/yacht-day-trip');
    expect(en.body.item).toMatchObject({ bookable: false, whatsappMessage: "Hello, I'd like to book: Yacht Day Trip" });
    const ar = await request(app).get('/api/v1/items/yacht-day-trip?lang=ar');
    expect(ar.body.item.whatsappMessage).toBe('مرحبًا، أود حجز: رحلة اليخت');
  });

  it('a WhatsApp-only item or category is not bookable', async () => {
    await makeItem(safari, { slug: 'busy-safari', priceUnit: 'PER_PERSON', whatsappOnly: true });
    expect((await request(app).get('/api/v1/items/busy-safari')).body.item.bookable).toBe(false);
    await makeItem(apartments, { slug: 'apt' });
    await prisma.category.update({ where: { id: apartments.id }, data: { whatsappOnly: true } });
    expect((await request(app).get('/api/v1/items/apt')).body.item).toMatchObject({ bookable: false, whatsappOnly: true });
  });

  it('shows routes and time slots that are active, in order', async () => {
    const taxi = await makeItem(transport, { slug: 'taxi', priceUnit: 'PER_VEHICLE', basePrice: null });
    await prisma.route.createMany({
      data: [
        { itemId: taxi.id, from: lt('Airport', 'المطار'), to: lt('City', 'المدينة'), price: '1800.00', sortOrder: 2 },
        { itemId: taxi.id, from: lt('City', 'المدينة'), to: lt('Beach', 'الشاطئ'), price: '150.00', roundTripPrice: '270.00', sortOrder: 1 },
        { itemId: taxi.id, from: lt('Old'), to: lt('Route'), price: '1.00', active: false },
      ],
    });
    const route = (await request(app).get('/api/v1/items/taxi?lang=ar')).body.item;
    expect(route.routes.map((r) => [r.from, r.to, r.price, r.roundTripPrice])).toEqual([
      ['المدينة', 'الشاطئ', '150.00', '270.00'],
      ['المطار', 'المدينة', '1800.00', null],
    ]);
    expect(route).toMatchObject({ fromPrice: '150.00', bookable: true });

    const trip = await makeItem(safari, { slug: 'safari-night', priceUnit: 'PER_PERSON' });
    await prisma.timeSlot.createMany({ data: [{ itemId: trip.id, startTime: '19:00', sortOrder: 2 }, { itemId: trip.id, startTime: '15:00', sortOrder: 1 }, { itemId: trip.id, startTime: '22:00', active: false }] });
    expect((await request(app).get('/api/v1/items/safari-night')).body.item.timeSlots.map((s) => s.startTime)).toEqual(['15:00', '19:00']);
  });

  it('archived item 404 publicly', async () => {
    await makeItem(apartments, { slug: 'old-apartment', archivedAt: new Date() });
    await makeItem(apartments, { slug: 'hidden-apartment', active: false });
    const closedHotel = await makeHotel({ active: false });
    await makeItem(hotels, { slug: 'room-in-closed-hotel', hotelId: closedHotel.id });
    for (const slug of ['old-apartment', 'hidden-apartment', 'room-in-closed-hotel', 'no-such-item']) {
      const res = await request(app).get(`/api/v1/items/${slug}`);
      expect(res.status, slug).toBe(404);
      expect(res.body.error.code).toBe('ITEM_NOT_FOUND');
    }
  });
});
