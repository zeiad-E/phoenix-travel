import * as paymentModel from '../models/payment.model.js';
import { transaction } from '../models/transaction.js';
import { notFound } from '../utils/httpError.js';
import { providers } from './payments/index.js';

// A provider reports a payment. `providerSlug` is its code in lower case, as in the URL; `event`
// is the request's { body, query, headers }. Settings are not checked: a guest may still pay a
// code they got before the admin switched the method off, and that money must be recorded.
export async function handleWebhook(providerSlug, event) {
  const provider = Object.values(providers).find(({ code }) => code.toLowerCase() === providerSlug);
  if (!provider?.verifyWebhook || !provider.isConfigured(process.env)) {
    throw notFound('PAYMENT_PROVIDER_NOT_FOUND', 'This payment provider does not exist.');
  }

  const { bookingReference, status, providerRef, amount, raw } = await provider.verifyWebhook(event);

  await transaction(async (tx) => {
    const booking = await paymentModel.lockBooking(bookingReference, tx);
    if (!booking) throw notFound('BOOKING_NOT_FOUND', 'This booking does not exist.');

    // Providers resend a webhook until it is answered. One already recorded changes nothing, not
    // even the booking: the admin may have marked it as refunded since.
    if (await paymentModel.findEvent({ provider: provider.code, providerRef, status }, tx)) return;

    await paymentModel.create(
      { bookingId: booking.id, provider: provider.code, amount: amount ?? booking.totalPrice, status, providerRef, raw: raw ?? {} },
      tx,
    );
    // A failed attempt says nothing about money already received, so it only marks an unpaid booking.
    if (status === 'PAID' || booking.paymentStatus === 'UNPAID') {
      await paymentModel.setBookingPaymentStatus(booking.id, status, tx);
    }
  });
}
