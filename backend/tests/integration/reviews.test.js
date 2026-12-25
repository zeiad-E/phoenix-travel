import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma, resetData } from '../setup/db.js';
import { createAdmin, login, lt, makeCategory, makeItem } from '../setup/fixtures.js';

const PUBLIC = '/api/v1/reviews';
const ADMIN = '/api/v1/admin/reviews';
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
  patch: (path, body) => request(app).patch(path).set('Cookie', session.accessCookie).send(body),
  delete: (path) => request(app).delete(path).set('Cookie', session.accessCookie),
};

const newReview = (overrides = {}) => ({
  name: 'Anna Schmidt',
  country: 'DE',
  email: 'anna@example.com',
  rating: 5,
  comment: 'A respectable, very good company.',
  ...overrides,
});
const send = (overrides) => request(app).post(PUBLIC).send(newReview(overrides));
const list = async (query = '') => (await request(app).get(`${PUBLIC}${query}`)).body;
const names = async (query) => (await list(query)).data.map((review) => review.name);

// A row straight in the database: no rate limit, any status.
const makeReview = (overrides = {}) => prisma.review.create({ data: { ...newReview(), status: 'APPROVED', ...overrides } });

describe('sending a review', () => {
  it('new review hidden until approved', async () => {
    const res = await send({ status: 'APPROVED', featured: true });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ review: { status: 'PENDING' } });
    expect(await list()).toEqual({ data: [], meta: { page: 1, pageSize: 20, total: 0 } });

    const review = await prisma.review.findFirst();
    expect(review).toMatchObject({ status: 'PENDING', featured: false, moderatedAt: null });
    expect((await admin.patch(`${ADMIN}/${review.id}`, { status: 'APPROVED' })).status).toBe(200);
    expect(await names()).toEqual(['Anna Schmidt']);
  });

  it('stores the IP only as a hash', async () => {
    await send();
    await send();
    const [first, second] = await prisma.review.findMany();
    expect(first.ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(second.ipHash).toBe(first.ipHash);
    expect(JSON.stringify(first)).not.toContain('127.0.0.1');
  });

  it('rating 6 → 400', async () => {
    const res = await send({ rating: 6 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_FAILED', details: [{ path: 'body.rating' }] });
    expect(await prisma.review.count()).toBe(0);
  });

  it('rejects bad fields, naming each one', async () => {
    const bad = {
      name: ['', '   ', 'x'.repeat(101), 'a\0b'],
      country: ['', 'XX', 'EU', 'DEU', 'Germany'],
      email: ['not-an-email'],
      rating: [0, 4.5, '5', null],
      comment: ['Too short', ' '.repeat(20), 'x'.repeat(2001), 'A good company\0'],
      itemId: ['no-such-item', 'a\0b'],
    };
    for (const [field, values] of Object.entries(bad)) {
      for (const value of values) {
        app = createApp(); // a fresh rate limit
        const res = await send({ [field]: value });
        expect(res.status, `${field}: ${JSON.stringify(value)}`).toBe(400);
        expect(res.body.error.details.map((d) => d.path)).toEqual([`body.${field}`]);
      }
    }
    expect(await prisma.review.count()).toBe(0);
  });

  it('country is upper-cased and email is optional', async () => {
    expect((await send({ country: 'eg', email: undefined })).status).toBe(201);
    expect(await prisma.review.findFirst()).toMatchObject({ country: 'EG', email: null });
  });

  it('can be about a visible item only', async () => {
    const category = await makeCategory();
    const item = await makeItem(category);
    const hidden = await makeItem(category, { active: false });
    expect((await send({ itemId: hidden.id })).status).toBe(400);
    expect((await send({ itemId: item.id })).status).toBe(201);
    expect((await prisma.review.findMany()).map((review) => review.itemId)).toEqual([item.id]);
  });

  it('4th review same IP same day → 429', async () => {
    // Mistakes do not use up the limit.
    for (let i = 0; i < 4; i += 1) expect((await send({ rating: 6 })).status).toBe(400);

    for (let i = 0; i < 3; i += 1) expect((await send()).status).toBe(201);
    const res = await send();
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('TOO_MANY_REVIEWS');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(23 * 60 * 60);
    expect(await prisma.review.count()).toBe(3);
  });

  it('honeypot filled → no row, and the answer looks like a real one', async () => {
    const res = await send({ website: 'https://spam.example' });
    expect(res.status).toBe(201);
    expect(await prisma.review.count()).toBe(0);

    const real = await send({ website: '' });
    expect(real.status).toBe(201);
    expect(real.body).toEqual(res.body);
    expect(await prisma.review.count()).toBe(1);
  });
});

describe('public reviews', () => {
  it('approved review appears with flag country and without email', async () => {
    const row = await makeReview({ ipHash: 'secret-hash', internalNote: 'private note', reply: 'Thank you!', repliedAt: new Date() });
    const { data } = await list();
    expect(data).toEqual([
      {
        id: row.id,
        name: 'Anna Schmidt',
        country: 'DE',
        rating: 5,
        comment: 'A respectable, very good company.',
        featured: false,
        reply: 'Thank you!',
        repliedAt: row.repliedAt.toISOString(),
        item: null,
        category: null,
        createdAt: row.createdAt.toISOString(),
      },
    ]);
  });

  it('rejected never public', async () => {
    await makeReview({ name: 'Rejected', status: 'REJECTED', featured: true });
    await makeReview({ name: 'Pending', status: 'PENDING', featured: true });
    expect(await names()).toEqual([]);
    expect(await names('?featured=true')).toEqual([]);
    expect((await request(app).get(`${PUBLIC}/summary`)).body.count).toBe(0);
  });

  it('newest first, in pages, and featured on request', async () => {
    for (const day of [1, 3, 2]) await makeReview({ name: `Day ${day}`, featured: day === 2, createdAt: new Date(`2027-01-0${day}T10:00:00Z`) });
    expect(await names()).toEqual(['Day 3', 'Day 2', 'Day 1']);
    expect(await names('?featured=true')).toEqual(['Day 2']);

    const page = await list('?page=2&pageSize=2');
    expect(page.data.map((review) => review.name)).toEqual(['Day 1']);
    expect(page.meta).toEqual({ page: 2, pageSize: 2, total: 3 });
  });

  it('names the item in the visitor language, unless the item is hidden', async () => {
    const category = await makeCategory({ slug: 'safari', name: lt('Safari', 'سفاري') });
    const item = await makeItem(category, { slug: 'desert-night', name: lt('Desert Night', 'ليلة في الصحراء') });
    await makeReview({ itemId: item.id });
    expect((await list('?lang=ar')).data[0]).toMatchObject({
      item: { slug: 'desert-night', name: 'ليلة في الصحراء' },
      category: { slug: 'safari', name: 'سفاري' },
    });

    await prisma.item.update({ where: { id: item.id }, data: { active: false } });
    expect((await list()).data[0]).toMatchObject({ item: null, category: null });
  });

  it('summary averages approved only', async () => {
    for (const rating of [5, 5, 4]) await makeReview({ rating });
    await makeReview({ rating: 1, status: 'PENDING' });
    await makeReview({ rating: 1, status: 'REJECTED' });
    const res = await request(app).get(`${PUBLIC}/summary`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ average: 4.7, count: 3, distribution: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 2 } });
  });

  it('summary with no reviews has no average', async () => {
    const res = await request(app).get(`${PUBLIC}/summary`);
    expect(res.body).toEqual({ average: null, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
  });
});

describe('admin reviews', () => {
  it('needs a signed-in admin', async () => {
    const { id } = await makeReview();
    expect((await request(app).get(ADMIN)).status).toBe(401);
    expect((await request(app).patch(`${ADMIN}/${id}`).send({ status: 'REJECTED' })).status).toBe(401);
    expect((await request(app).delete(`${ADMIN}/${id}`)).status).toBe(401);
  });

  it('lists every review with its private fields, filtered by status', async () => {
    await makeReview({ name: 'Approved', createdAt: new Date('2027-01-01T10:00:00Z') });
    await makeReview({ name: 'Pending', status: 'PENDING', internalNote: 'sample', createdAt: new Date('2027-01-02T10:00:00Z') });

    const all = await admin.get(ADMIN);
    expect(all.status).toBe(200);
    expect(all.body.data.map((review) => review.name)).toEqual(['Pending', 'Approved']);
    expect(all.body.data[0]).toMatchObject({ status: 'PENDING', email: 'anna@example.com', internalNote: 'sample' });
    expect(all.body.data[0]).not.toHaveProperty('ipHash');

    const pending = await admin.get(`${ADMIN}?status=PENDING&pageSize=1`);
    expect(pending.body.data.map((review) => review.name)).toEqual(['Pending']);
    expect(pending.body.meta).toEqual({ page: 1, pageSize: 1, total: 1 });
    expect((await admin.get(`${ADMIN}?status=HIDDEN`)).status).toBe(400);
  });

  it('approves, hides again and records when', async () => {
    const { id } = await makeReview({ status: 'PENDING' });
    const approved = (await admin.patch(`${ADMIN}/${id}`, { status: 'APPROVED', featured: true })).body.review;
    expect(approved).toMatchObject({ status: 'APPROVED', featured: true, moderatedAt: expect.any(String) });
    expect(await names('?featured=true')).toEqual(['Anna Schmidt']);

    // Sending the same status again is not a new decision.
    expect((await admin.patch(`${ADMIN}/${id}`, { status: 'APPROVED' })).body.review.moderatedAt).toBe(approved.moderatedAt);

    expect((await admin.patch(`${ADMIN}/${id}`, { status: 'REJECTED' })).body.review.status).toBe('REJECTED');
    expect(await names()).toEqual([]);
    expect((await admin.patch(`${ADMIN}/${id}`, { status: 'PENDING' })).body.review.moderatedAt).toBeNull();
  });

  it('edits the name and comment', async () => {
    const { id } = await makeReview();
    const res = await admin.patch(`${ADMIN}/${id}`, { name: 'Anna S.', comment: 'A very good company, thank you.' });
    expect(res.status).toBe(200);
    expect((await list()).data[0]).toMatchObject({ name: 'Anna S.', comment: 'A very good company, thank you.' });

    for (const body of [{}, { comment: 'short' }, { name: '' }, { status: 'HIDDEN' }, { rating: 1 }]) {
      expect((await admin.patch(`${ADMIN}/${id}`, body)).status, JSON.stringify(body)).toBe(400);
    }
  });

  it('replies publicly, and clearing the reply clears its date', async () => {
    const { id } = await makeReview();
    const replied = (await admin.patch(`${ADMIN}/${id}`, { reply: 'Thank you, Anna!' })).body.review;
    expect(replied).toMatchObject({ reply: 'Thank you, Anna!', repliedAt: expect.any(String) });
    expect((await list()).data[0]).toMatchObject({ reply: 'Thank you, Anna!', repliedAt: replied.repliedAt });

    // Changing something else keeps the reply.
    expect((await admin.patch(`${ADMIN}/${id}`, { featured: true })).body.review).toMatchObject({ reply: 'Thank you, Anna!', repliedAt: replied.repliedAt });
    // Saving the form with the reply untouched keeps its date.
    expect((await admin.patch(`${ADMIN}/${id}`, { reply: 'Thank you, Anna!', featured: true })).body.review.repliedAt).toBe(replied.repliedAt);

    for (const empty of ['', null]) {
      await admin.patch(`${ADMIN}/${id}`, { reply: 'Thanks!' });
      expect((await admin.patch(`${ADMIN}/${id}`, { reply: empty })).body.review).toMatchObject({ reply: null, repliedAt: null });
    }
  });

  it('deletes a review', async () => {
    const { id } = await makeReview();
    expect((await admin.delete(`${ADMIN}/${id}`)).status).toBe(204);
    expect(await prisma.review.count()).toBe(0);

    for (const res of [await admin.delete(`${ADMIN}/${id}`), await admin.patch(`${ADMIN}/${id}`, { featured: true })]) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('REVIEW_NOT_FOUND');
    }
  });
});
