import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { settings as seedSettings } from '../../src/db/seed/data/settings.js';
import { prisma, resetData } from '../setup/db.js';
import { createAdmin, login } from '../setup/fixtures.js';

let app;
let session;

beforeEach(async () => {
  await resetData();
  await prisma.setting.createMany({
    data: [
      ...Object.entries(seedSettings).map(([key, value]) => ({ key, value })),
      { key: 'system.starterContentSeededAt', value: '2026-12-22T10:00:00.000Z' },
    ],
  });
  app = createApp();
  await createAdmin('owner');
  session = await login(app, 'owner');
});
afterAll(() => prisma.$disconnect());

const setSocial = (social) => prisma.setting.update({ where: { key: 'social' }, data: { value: social } });

describe('GET /settings/public', () => {
  it('public settings omit empty social links', async () => {
    await setSocial({ facebook: 'https://facebook.com/phoenixtravel', instagram: '', tiktok: '', youtube: '' });
    const res = await request(app).get('/api/v1/settings/public');
    expect(res.status).toBe(200);
    expect(res.body.social).toEqual({ facebook: 'https://facebook.com/phoenixtravel' });
  });

  it('public settings localize LT values', async () => {
    const ar = await request(app).get('/api/v1/settings/public?lang=ar');
    expect(ar.body.brand.name).toBe('فونكس ترافل');
    expect(ar.body.contact.address).toBe('مرسى مطروح، مصر');
    const en = await request(app).get('/api/v1/settings/public').set('Accept-Language', 'en');
    expect(en.body.brand.name).toBe('Phoenix Travel');
  });

  it('every empty value is left out, and the rest is there', async () => {
    const res = await request(app).get('/api/v1/settings/public');
    expect(res.body).toEqual({
      brand: { name: 'Phoenix Travel' },
      contact: {
        phone: '+201112404347',
        whatsapp: '+201112404347',
        address: 'Marsa Matrouh, Egypt',
        map: { lat: 31.3543, lng: 27.2373 },
      },
      social: {},
      booking: { holdHours: 24 },
      payments: { methods: ['CASH'] },
    });
  });

  it('falls back to defaults for a setting missing from the database', async () => {
    await prisma.setting.delete({ where: { key: 'booking.holdHours' } });
    const res = await request(app).get('/api/v1/settings/public');
    expect(res.body.booking.holdHours).toBe(24);
  });
});

describe('GET|PUT /admin/settings', () => {
  const put = (body) => request(app).put('/api/v1/admin/settings').set('Cookie', session.accessCookie).send(body);

  it('lists every editable setting raw, and never the internal ones', async () => {
    const res = await request(app).get('/api/v1/admin/settings').set('Cookie', session.accessCookie);
    expect(res.status).toBe(200);
    expect(res.body.settings['brand.name']).toEqual({ en: 'Phoenix Travel', ar: 'فونكس ترافل' });
    expect(res.body.settings.social).toEqual({ facebook: '', instagram: '', tiktok: '', youtube: '' });
    expect(Object.keys(res.body.settings).some((key) => key.startsWith('system.'))).toBe(false);
  });

  it('updates only the keys sent, and tidies phone numbers', async () => {
    const res = await put({ 'contact.whatsapp': '+20 111 240-4348', social: { instagram: 'https://instagram.com/phoenix' } });
    expect(res.status).toBe(200);
    expect(res.body.settings['contact.whatsapp']).toBe('+201112404348');
    expect(res.body.settings['contact.phone']).toBe('+201112404347');
    expect(res.body.settings.social).toEqual({ facebook: '', instagram: 'https://instagram.com/phoenix', tiktok: '', youtube: '' });
    const pub = await request(app).get('/api/v1/settings/public');
    expect(pub.body.social).toEqual({ instagram: 'https://instagram.com/phoenix' });
  });

  it('unknown setting key → 400', async () => {
    for (const body of [{ 'site.theme': 'dark' }, { 'system.starterContentSeededAt': 'x' }]) {
      const res = await put(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    }
    expect(await prisma.setting.findUnique({ where: { key: 'site.theme' } })).toBeNull();
  });

  it('invalid whatsapp number → 400', async () => {
    for (const value of ['01112404347', '+20abc', '', '+0123456789']) {
      const res = await put({ 'contact.whatsapp': value });
      expect(res.status, value).toBe(400);
      expect(res.body.error.details[0].path).toBe('body.contact.whatsapp');
    }
  });

  it('rejects bad values for the other settings', async () => {
    const cases = [
      { social: { facebook: 'javascript:alert(1)' } },
      { social: { myspace: 'https://myspace.com/x' } },
      { 'contact.email': 'not-an-email' },
      { 'contact.map': { lat: 200, lng: 27 } },
      { 'booking.holdHours': 0 },
      { 'payments.enabled': [] },
      { 'payments.enabled': ['PAYMOB'] }, // not integrated yet
      {},
    ];
    for (const body of cases) {
      expect((await put(body)).status, JSON.stringify(body)).toBe(400);
    }
  });

  it('an invalid key in a batch changes nothing', async () => {
    const res = await put({ 'booking.holdHours': 48, 'contact.whatsapp': 'nope' });
    expect(res.status).toBe(400);
    expect((await prisma.setting.findUnique({ where: { key: 'booking.holdHours' } })).value).toBe(24);
  });
});
