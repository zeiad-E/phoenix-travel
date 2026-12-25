import { prisma } from '../db/prisma.js';

// Data access for bookings.

// Bookings that take up rooms, dates or places: confirmed and completed ones, and pending ones
// until their hold runs out (even if the expiry job has not marked them yet, BKG-02).
const holding = (now) => ({
  OR: [
    { status: { in: ['CONFIRMED', 'COMPLETED'] } },
    { status: 'PENDING', OR: [{ holdExpiresAt: null }, { holdExpiresAt: { gt: now } }] },
  ],
});

// Holding bookings of these items that touch [start, end). No end date = a single day.
export const findHolding = (itemIds, start, end, now, db = prisma) =>
  db.booking.findMany({
    where: {
      itemId: { in: itemIds },
      startDate: { lt: end },
      AND: [{ OR: [{ endDate: { gt: start } }, { endDate: null, startDate: { gte: start } }] }, holding(now)],
    },
    orderBy: { startDate: 'asc' },
  });

const ADMIN_INCLUDE = {
  item: { select: { id: true, slug: true, name: true, archivedAt: true, category: { select: { id: true, slug: true, name: true } } } },
  createdByAdmin: { select: { id: true, username: true } },
  statusChangedByAdmin: { select: { id: true, username: true } },
};

// The next booking number, taken before the insert because the reference is made from it.
export async function nextSeq(tx) {
  const [{ seq }] = await tx.$queryRaw`SELECT nextval(pg_get_serial_sequence('"Booking"', 'seq')) AS seq`;
  return Number(seq);
}

export const create = (data, db = prisma) => db.booking.create({ data, include: ADMIN_INCLUDE });
export const findById = (id, db = prisma) => db.booking.findUnique({ where: { id }, include: ADMIN_INCLUDE });
export const update = (id, data, db = prisma) => db.booking.update({ where: { id }, data, include: ADMIN_INCLUDE });

// Newest first. Returns [rows, total]. `from` and `to` are Dates, both inclusive, on the start date.
export function list({ status, categoryId, itemId, from, to, q, skip, take }) {
  const phone = q?.replace(/\D/g, '').replace(/^0+/, ''); // 0100… finds +20100…
  const contains = (text) => ({ contains: text, mode: 'insensitive' });
  const where = {
    status,
    itemId,
    item: categoryId ? { categoryId } : undefined,
    startDate: from || to ? { gte: from, lte: to } : undefined,
    OR: q
      ? [{ customerName: contains(q) }, { reference: contains(q) }, ...(phone?.length >= 3 ? [{ customerPhone: { contains: phone } }] : [])]
      : undefined,
  };
  return prisma.$transaction([
    prisma.booking.findMany({ where, orderBy: { seq: 'desc' }, skip, take, include: ADMIN_INCLUDE }),
    prisma.booking.count({ where }),
  ]);
}

// Marks pending bookings whose hold ran out. Returns how many.
export const expirePending = async (now) =>
  (await prisma.booking.updateMany({ where: { status: 'PENDING', holdExpiresAt: { lte: now } }, data: { status: 'EXPIRED' } })).count;
