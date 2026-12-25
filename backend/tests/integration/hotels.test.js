import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma, resetData } from '../setup/db.js';
import { createAdmin, login, lt, makeCategory, makeHotel, makeImage, makeItem } from '../setup/fixtures.js';

const ADMIN = '/api/v1/admin/hotels';
let app;
let session;
let rooms;

beforeEach(async () => {
  await resetData();
  app = createApp();
  await createAdmin('owner');
  session = await login(app, 'owner');
  rooms = await makeCategory({ slug: 'hotels', bookingMode: 'STOCK' });
});
afterAll(() => prisma.$disconnect());

const admin = {
  get: (path) => request(app).get(path).set('Cookie', session.accessCookie),
  post: (path, body) => request(app).post(path).set('Cookie', session.accessCookie).send(body),
  patch: (path, body) => request(app).patch(path).set('Cookie', session.accessCookie).send(body),
  delete: (path) => request(app).delete(path).set('Cookie', session.accessCookie),
};

describe('public hotels', () => {
  it('lists active hotels in order, localized, with stars, cover and the cheapest room', async () => {
    const photo = await makeImage();
    const beach = await makeHotel({ slug: 'beach-resort', sortOrder: 2, stars: 4, name: lt('Beach Resort', 'بيتش ريزورت'), address: lt('Agiba Road', 'طريق عجيبة') });
    await prisma.hotelMedia.create({ data: { hotelId: beach.id, mediaId: photo.id, isCover: true } });
    await makeHotel({ slug: 'city-inn', sortOrder: 1 });
    await makeHotel({ slug: 'closed-hotel', active: false });
    await makeItem(rooms, { hotelId: beach.id, basePrice: '1500.00' });
    await makeItem(rooms, { hotelId: beach.id, basePrice: '1200.00' });

    const res = await request(app).get('/api/v1/hotels?lang=ar');
    expect(res.status).toBe(200);
    expect(res.body.data.map((h) => h.slug)).toEqual(['city-inn', 'beach-resort']);
    expect(res.body.data[1]).toMatchObject({ name: 'بيتش ريزورت', address: 'طريق عجيبة', stars: 4, fromPrice: '1200.00' });
    expect(res.body.data[1].cover.src).toBe(`/uploads/${photo.path}`);
    expect(res.body.data[0].fromPrice).toBeNull();
  });

  it('hotel lists only its rooms', async () => {
    const beach = await makeHotel({ slug: 'beach-resort', facilities: { en: ['Pool', 'Wi-Fi'], ar: ['حمام سباحة', 'واي فاي'] } });
    const other = await makeHotel({ slug: 'city-inn' });
    await makeItem(rooms, { slug: 'sea-view-double', hotelId: beach.id, sortOrder: 2 });
    await makeItem(rooms, { slug: 'garden-single', hotelId: beach.id, sortOrder: 1 });
    await makeItem(rooms, { slug: 'closed-room', hotelId: beach.id, active: false });
    await makeItem(rooms, { slug: 'archived-room', hotelId: beach.id, archivedAt: new Date() });
    await makeItem(rooms, { slug: 'city-double', hotelId: other.id });

    const res = await request(app).get('/api/v1/hotels/beach-resort');
    expect(res.status).toBe(200);
    expect(res.body.hotel).toMatchObject({ slug: 'beach-resort', facilities: ['Pool', 'Wi-Fi'] });
    expect(res.body.rooms.map((room) => room.slug)).toEqual(['garden-single', 'sea-view-double']);
    expect(res.body.rooms[0]).toMatchObject({ hotel: { slug: 'beach-resort' }, priceUnit: 'PER_NIGHT', bookable: true });
  });

  it('an inactive hotel is hidden publicly but listed for admin', async () => {
    const closed = await makeHotel({ slug: 'closed-hotel', active: false });
    expect((await request(app).get('/api/v1/hotels/closed-hotel')).status).toBe(404);
    const adm = await admin.get(ADMIN);
    expect(adm.body.data.map((h) => h.id)).toEqual([closed.id]);
  });

  it("rooms are hidden while the hotels category is hidden (HTL-0A)", async () => {
    const beach = await makeHotel({ slug: 'beach-resort' });
    await makeItem(rooms, { hotelId: beach.id });
    await prisma.category.update({ where: { id: rooms.id }, data: { active: false } });
    expect((await request(app).get('/api/v1/hotels/beach-resort')).body.rooms).toEqual([]);
  });
});

describe('admin hotels', () => {
  const newHotel = (overrides = {}) => ({ name: { en: 'Beach Resort', ar: 'بيتش ريزورت' }, stars: 4, lat: 31.35, lng: 27.23, ...overrides });

  it('creates a hotel with a slug from its English name, then edits it', async () => {
    const res = await admin.post(ADMIN, newHotel({ facilities: { en: ['Pool'] } }));
    expect(res.status).toBe(201);
    expect(res.body.hotel).toMatchObject({ slug: 'beach-resort', stars: 4, active: true, roomCount: 0, facilities: { en: ['Pool'] } });
    expect((await admin.post(ADMIN, newHotel())).body.hotel.slug).toBe('beach-resort-2');

    const edited = await admin.patch(`${ADMIN}/${res.body.hotel.id}`, { stars: null, active: false });
    expect(edited.status).toBe(200);
    expect(edited.body.hotel).toMatchObject({ stars: null, active: false, name: { en: 'Beach Resort', ar: 'بيتش ريزورت' } });
    expect((await admin.get(`${ADMIN}/${res.body.hotel.id}`)).body.hotel.media).toEqual([]);
  });

  it('validates stars, coordinates and names', async () => {
    for (const body of [newHotel({ stars: 6 }), newHotel({ stars: 0 }), newHotel({ lat: 95 }), newHotel({ name: { en: 'Resort' } })]) {
      expect((await admin.post(ADMIN, body)).status, JSON.stringify(body)).toBe(400);
    }
    expect((await admin.patch(`${ADMIN}/no-such-hotel`, { stars: 3 })).status).toBe(404);
  });

  it('a hotel with rooms cannot be deleted → 409 HOTEL_NOT_EMPTY', async () => {
    const hotel = await makeHotel();
    const room = await makeItem(rooms, { hotelId: hotel.id, archivedAt: new Date() });
    const res = await admin.delete(`${ADMIN}/${hotel.id}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('HOTEL_NOT_EMPTY');

    await prisma.item.delete({ where: { id: room.id } });
    expect((await admin.delete(`${ADMIN}/${hotel.id}`)).status).toBe(204);
  });
});
