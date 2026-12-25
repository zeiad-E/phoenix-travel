import { prisma } from '../db/prisma.js';

// Payment attempts reported by providers, and the booking fields a payment changes.

// Holds the booking row until the transaction ends, so webhooks for one booking run one by one.
export async function lockBooking(reference, tx) {
  const [booking] = await tx.$queryRaw`
    SELECT "id", "totalPrice", "paymentStatus" FROM "Booking" WHERE "reference" = ${reference} FOR UPDATE`;
  return booking ?? null;
}

export const findEvent = ({ provider, providerRef, status }, db = prisma) => db.payment.findFirst({ where: { provider, providerRef, status } });

export const create = (data, db = prisma) => db.payment.create({ data });

export const setBookingPaymentStatus = (bookingId, paymentStatus, db = prisma) =>
  db.booking.update({ where: { id: bookingId }, data: { paymentStatus } });
