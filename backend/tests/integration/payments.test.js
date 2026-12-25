import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { providers } from '../../src/services/payments/index.js';
import { unauthorized } from '../../src/utils/httpError.js';
import { prisma, resetData } from '../setup/db.js';
import { makeBooking, makeCategory, makeItem } from '../setup/fixtures.js';

const WEBHOOK = '/api/v1/payments/paymob/webhook';
const realPaymob = providers.PAYMOB;
let app;
let booking;

// Stands in for a finished Paymob integration: the test's body is the verified result, and a
// wrong ?hmac is refused like a bad signature.
const fakePaymob = {
  code: 'PAYMOB',
  isConfigured: () => true,
  start: () => ({ type: 'redirect', url: 'https://pay.example/checkout' }),
  verifyWebhook({ body, query }) {
    if (query.hmac === 'wrong') throw unauthorized('INVALID_SIGNATURE', 'The signature is not valid.');
    return { ...body, raw: { source: 'fake', payload: body } };
  },
};

beforeEach(async () => {
  await resetData();
  providers.PAYMOB = fakePaymob;
  app = createApp();
  booking = await makeBooking(await makeItem(await makeCategory()), { totalPrice: '1000.00' });
});
afterEach(() => {
  providers.PAYMOB = realPaymob;
  vi.unstubAllEnvs();
});
afterAll(() => prisma.$disconnect());

const send = (event, path = WEBHOOK) => request(app).post(path).send({ bookingReference: booking.reference, providerRef: 'tx-1', ...event });
const paymentStatus = async () => (await prisma.booking.findUnique({ where: { id: booking.id } })).paymentStatus;
const payments = () => prisma.payment.findMany({ orderBy: { createdAt: 'asc' } });

describe('payment webhook', () => {
  it('webhook via fake provider marks booking PAID', async () => {
    const res = await send({ status: 'PAID', amount: '250.50' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true }); // nothing of the payload comes back

    expect(await paymentStatus()).toBe('PAID');
    const [payment, ...others] = await payments();
    expect(others).toEqual([]);
    expect(payment).toMatchObject({ bookingId: booking.id, provider: 'PAYMOB', status: 'PAID', providerRef: 'tx-1', raw: { source: 'fake' } });
    expect(payment.amount.toFixed(2)).toBe('250.50');
  });

  it("uses the booking's total when the provider gives no amount", async () => {
    await send({ status: 'PAID' });
    expect((await payments())[0].amount.toFixed(2)).toBe('1000.00');
  });

  it('a repeated webhook adds no second Payment', async () => {
    await send({ status: 'PAID' });
    // The dashboard refunds the guest; a late retry of the old event must not undo that.
    await prisma.booking.update({ where: { id: booking.id }, data: { paymentStatus: 'REFUNDED' } });

    const retry = await send({ status: 'PAID' });
    expect(retry.status).toBe(200);
    expect(await payments()).toHaveLength(1);
    expect(await paymentStatus()).toBe('REFUNDED');
  });

  it('the same webhook sent several times at once adds one Payment', async () => {
    const waitingForLock = async () =>
      (await prisma.$queryRaw`SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`).length;

    // Holding the booking row until all three wait for it makes them really collide.
    let sent;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${booking.id} FOR UPDATE`;
      sent = Promise.all([1, 2, 3].map(() => send({ status: 'PAID' })));
      await vi.waitFor(async () => expect(await waitingForLock()).toBe(3), { timeout: 4000 });
    });

    expect((await sent).map((res) => res.status)).toEqual([200, 200, 200]);
    expect(await payments()).toHaveLength(1);
  });

  it('FAILED marks an unpaid booking FAILED, and a later payment makes it PAID', async () => {
    await send({ status: 'FAILED' });
    expect(await paymentStatus()).toBe('FAILED');
    await send({ status: 'PAID', providerRef: 'tx-2' });
    expect(await paymentStatus()).toBe('PAID');
    expect((await payments()).map((payment) => payment.status)).toEqual(['FAILED', 'PAID']);
  });

  it('FAILED after PAID keeps PAID', async () => {
    await send({ status: 'PAID' });
    const res = await send({ status: 'FAILED', providerRef: 'tx-2' });
    expect(res.status).toBe(200);
    expect(await paymentStatus()).toBe('PAID');
    expect(await payments()).toHaveLength(2); // the failed attempt is still on record
  });

  it('a webhook the provider cannot verify changes nothing', async () => {
    const res = await send({ status: 'PAID' }, `${WEBHOOK}?hmac=wrong`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_SIGNATURE');
    expect(await paymentStatus()).toBe('UNPAID');
    expect(await payments()).toEqual([]);
  });

  it('unknown booking reference → 404 BOOKING_NOT_FOUND', async () => {
    const res = await send({ status: 'PAID', bookingReference: 'PX-2027-99999' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('BOOKING_NOT_FOUND');
    expect(await payments()).toEqual([]);
  });
});

describe('providers without a webhook', () => {
  it('unconfigured provider webhook → 404', async () => {
    providers.PAYMOB = realPaymob;
    vi.stubEnv('PAYMOB_API_KEY', '');
    const res = await send({ status: 'PAID' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('PAYMENT_PROVIDER_NOT_FOUND');
    expect(await paymentStatus()).toBe('UNPAID');
  });

  it.each(['cash', 'bitcoin', 'PAYMOB', 'constructor'])('/payments/%s/webhook → 404', async (code) => {
    const res = await send({ status: 'PAID' }, `/api/v1/payments/${code}/webhook`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('PAYMENT_PROVIDER_NOT_FOUND');
  });
});
