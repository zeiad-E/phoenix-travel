import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma, resetData } from '../setup/db.js';
import { createAdmin, login, lt, makeCategory, makeImage, makeItem } from '../setup/fixtures.js';

const ADMIN = '/api/v1/admin/categories';
let app;
let session;

beforeEach(async () => {
  await resetData();
  app = createApp();
  await createAdmin('owner');
  session = await login(app, 'owner');
});
afterAll(() => prisma.$disconnect());

const admin = {
  get: (path) => request(app).get(path).set('Cookie', session.accessCookie),
  post: (path, body) => request(app).post(path).set('Cookie', session.accessCookie).send(body),
  patch: (path, body) => request(app).patch(path).set('Cookie', session.accessCookie).send(body),
  delete: (path) => request(app).delete(path).set('Cookie', session.accessCookie),
};

const newCategory = (overrides = {}) => ({ bookingMode: 'ACTIVITY', name: { en: 'Desert Safari', ar: 'رحلات السفاري' }, ...overrides });

describe('public categories', () => {
  it('inactive category hidden publicly but listed for admin', async () => {
    await makeCategory({ slug: 'apartments', sortOrder: 1 });
    await makeCategory({ slug: 'hotels', bookingMode: 'STOCK', active: false, sortOrder: 2 });

    const pub = await request(app).get('/api/v1/categories');
    expect(pub.status).toBe(200);
    expect(pub.body.data.map((c) => c.slug)).toEqual(['apartments']);
    expect((await request(app).get('/api/v1/categories/hotels')).status).toBe(404);

    const adm = await admin.get(ADMIN);
    expect(adm.body.data.map((c) => c.slug)).toEqual(['apartments', 'hotels']);
  });

  it('lists categories in order, localized, with cover image and "from" price', async () => {
    const cover = await makeImage({ alt: lt('Beach view', 'منظر البحر') });
    const apartments = await makeCategory({ slug: 'apartments', sortOrder: 2, name: lt('Apartments', 'شقق'), coverMediaId: cover.id });
    const transport = await makeCategory({ slug: 'transportation', bookingMode: 'ROUTE', sortOrder: 1, name: lt('Transport', 'مواصلات') });
    await makeItem(apartments, { basePrice: '700.00' });
    await makeItem(apartments, { basePrice: '600.00' });
    await makeItem(apartments, { basePrice: '100.00', active: false }); // hidden items do not count
    await makeItem(apartments, { basePrice: '50.00', archivedAt: new Date() });
    const taxi = await makeItem(transport, { priceUnit: 'PER_VEHICLE', basePrice: null });
    await prisma.route.createMany({
      data: [
        { itemId: taxi.id, from: lt('City'), to: lt('Beach'), price: '150.00' },
        { itemId: taxi.id, from: lt('Airport'), to: lt('City'), price: '1800.00' },
      ],
    });

    const res = await request(app).get('/api/v1/categories?lang=ar');
    expect(res.body.data.map((c) => [c.slug, c.name, c.fromPrice])).toEqual([
      ['transportation', 'مواصلات', '150.00'],
      ['apartments', 'شقق', '600.00'],
    ]);
    const card = res.body.data[1];
    expect(card.cover).toMatchObject({ kind: 'IMAGE', alt: 'منظر البحر', src: `/uploads/${cover.path}` });
    expect(card.cover.variants['480']).toBe(`/uploads/${cover.variants['480']}`);
    expect(card.bookingMode).toBe('UNIT');
  });

  it('category page lists its active items, paginated', async () => {
    const category = await makeCategory({ slug: 'apartments', description: lt('Near the beach', 'قريب من البحر') });
    for (let i = 1; i <= 5; i += 1) await makeItem(category, { slug: `apt-${i}`, sortOrder: i });
    await makeItem(category, { slug: 'apt-hidden', active: false });

    const res = await request(app).get('/api/v1/categories/apartments?page=2&pageSize=2');
    expect(res.status).toBe(200);
    expect(res.body.category).toMatchObject({ slug: 'apartments', description: 'Near the beach' });
    expect(res.body.items.data.map((it) => it.slug)).toEqual(['apt-3', 'apt-4']);
    expect(res.body.items.meta).toEqual({ page: 2, pageSize: 2, total: 5 });
    expect(res.body.items.data[0]).toMatchObject({ basePrice: '500.00', priceUnit: 'PER_NIGHT', bookable: true });
  });

  it('category page filters by text (any language, any case) and by price', async () => {
    const category = await makeCategory({ slug: 'apartments' });
    await makeItem(category, { slug: 'panorama', name: lt('Panorama Beach 502', 'بانوراما بيتش ٥٠٢'), basePrice: '600.00' });
    await makeItem(category, { slug: 'lido', name: lt('Lido Class 7', 'ليدو كلاس ٧'), basePrice: '700.00' });
    await makeItem(category, { slug: 'green', name: lt('Green Building', 'العمارة الخضراء'), basePrice: '800.00' });

    const slugs = async (query) => (await request(app).get(`/api/v1/categories/apartments?${query}`)).body.items.data.map((it) => it.slug);
    expect(await slugs('q=PANORAMA')).toEqual(['panorama']);
    expect(await slugs(`q=${encodeURIComponent('ليدو')}`)).toEqual(['lido']);
    expect(await slugs('minPrice=650')).toEqual(['lido', 'green']);
    expect(await slugs('maxPrice=700&minPrice=600')).toEqual(['panorama', 'lido']);
    // Date and guest filters are accepted; availability arrives with the booking engine (P5).
    expect(await slugs('from=2027-08-08&to=2027-08-10&guests=4')).toHaveLength(3);
  });

  it('rejects bad filters', async () => {
    await makeCategory({ slug: 'apartments' });
    for (const query of ['minPrice=-1', 'from=2027-08-10&to=2027-08-08', 'from=2027-02-30&to=2027-03-02', 'pageSize=500', 'guests=0']) {
      expect((await request(app).get(`/api/v1/categories/apartments?${query}`)).status, query).toBe(400);
    }
  });
});

describe('admin categories', () => {
  it('slug auto-generated from en name and unique', async () => {
    const first = await admin.post(ADMIN, newCategory());
    expect(first.status).toBe(201);
    expect(first.body.category).toMatchObject({ slug: 'desert-safari', bookingMode: 'ACTIVITY', active: true, itemCount: 0 });
    const second = await admin.post(ADMIN, newCategory());
    expect(second.body.category.slug).toBe('desert-safari-2');
  });

  it('a slug typed by the admin must be free → 409 SLUG_TAKEN', async () => {
    await makeCategory({ slug: 'safari' });
    const res = await admin.post(ADMIN, newCategory({ slug: 'safari' }));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SLUG_TAKEN');
    const other = await makeCategory();
    expect((await admin.patch(`${ADMIN}/${other.id}`, { slug: 'safari' })).body.error.code).toBe('SLUG_TAKEN');
  });

  it('a name without Latin letters needs a typed slug', async () => {
    const res = await admin.post(ADMIN, newCategory({ name: { en: 'سفاري', ar: 'سفاري' } }));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('body.slug');
  });

  it('validates names, deposits and references', async () => {
    const cases = [
      newCategory({ name: { en: 'Safari' } }), // Arabic name missing
      newCategory({ bookingMode: 'BOAT' }),
      newCategory({ slug: 'Bad Slug' }),
      newCategory({ depositType: 'FIXED' }), // no amount
      newCategory({ depositType: 'PERCENT', depositValue: '150' }),
      newCategory({ depositType: 'FIXED', depositValue: '12.345' }),
      newCategory({ coverMediaId: 'no-such-media' }),
    ];
    for (const body of cases) {
      const res = await admin.post(ADMIN, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
    const ok = await admin.post(ADMIN, newCategory({ depositType: 'FIXED', depositValue: 500 }));
    expect(ok.body.category.depositValue).toBe('500.00');
  });

  it('edits a category, and setting the deposit to NONE clears its amount', async () => {
    const created = (await admin.post(ADMIN, newCategory({ depositType: 'PERCENT', depositValue: '20' }))).body.category;
    const res = await admin.patch(`${ADMIN}/${created.id}`, { active: false, depositType: 'NONE', summary: { ar: 'سهرة في الصحرا' } });
    expect(res.status).toBe(200);
    expect(res.body.category).toMatchObject({ active: false, depositType: 'NONE', depositValue: null, summary: { ar: 'سهرة في الصحرا' } });
    expect((await admin.get(`${ADMIN}/${created.id}`)).body.category.name).toEqual({ en: 'Desert Safari', ar: 'رحلات السفاري' });
  });

  it('MODE_LOCKED', async () => {
    const category = await makeCategory({ bookingMode: 'UNIT' });
    expect((await admin.patch(`${ADMIN}/${category.id}`, { bookingMode: 'STOCK' })).status).toBe(200); // still empty
    await makeItem(category, { archivedAt: new Date() }); // archived items count too
    const res = await admin.patch(`${ADMIN}/${category.id}`, { bookingMode: 'UNIT' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('MODE_LOCKED');
    expect((await admin.patch(`${ADMIN}/${category.id}`, { bookingMode: 'STOCK', sortOrder: 3 })).status).toBe(200); // same mode is fine
  });

  it('CATEGORY_NOT_EMPTY', async () => {
    const category = await makeCategory();
    const item = await makeItem(category);
    const res = await admin.delete(`${ADMIN}/${category.id}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CATEGORY_NOT_EMPTY');

    await prisma.item.delete({ where: { id: item.id } });
    expect((await admin.delete(`${ADMIN}/${category.id}`)).status).toBe(204);
    expect((await admin.get(`${ADMIN}/${category.id}`)).status).toBe(404);
  });
});
