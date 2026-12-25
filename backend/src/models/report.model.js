import { prisma } from '../db/prisma.js';
import { Prisma } from '../generated/prisma/client.ts';
import { parseDateOnly } from '../utils/dates.js';

// Read-only queries behind the dashboard counters and the reports. A period is
// { start, end } as 'YYYY-MM-DD' strings, half-open like every range: [start, end).
// A booking belongs to the period its startDate falls in.

const inPeriod = ({ start, end }) => ({ startDate: { gte: parseDateOnly(start), lt: parseDateOnly(end) } });
const inPeriodSql = ({ start, end }) => Prisma.sql`b."startDate" >= ${start}::date AND b."startDate" < ${end}::date`;

// Bookings that bring in money: the guest is coming or has been.
const SOLD = { status: { in: ['CONFIRMED', 'COMPLETED'] } };
const SOLD_SQL = Prisma.sql`b."status" IN ('CONFIRMED', 'COMPLETED')`;

// ── Counters ──

// Pending bookings still inside their hold. The expiry job marks the others a little later.
export const countPendingBookings = (now) =>
  prisma.booking.count({ where: { status: 'PENDING', OR: [{ holdExpiresAt: null }, { holdExpiresAt: { gt: now } }] } });

export const countConfirmedStarts = (period) => prisma.booking.count({ where: { status: 'CONFIRMED', ...inPeriod(period) } });

export const countPendingReviews = () => prisma.review.count({ where: { status: 'PENDING' } });

// ── Summary ──

export const countByStatus = (period) =>
  prisma.booking.groupBy({ by: ['status'], where: inPeriod(period), _count: { _all: true } });

// Per category: bookings of any status, and the revenue of the sold ones.
export const totalsByCategory = (period) => prisma.$queryRaw`
  SELECT c."id" AS "categoryId", c."slug", c."name",
         COUNT(*)::int AS "count",
         COALESCE(SUM(b."totalPrice") FILTER (WHERE ${SOLD_SQL}), 0) AS "revenue"
  FROM "Booking" b
  JOIN "Item" i ON i."id" = b."itemId"
  JOIN "Category" c ON c."id" = i."categoryId"
  WHERE ${inPeriodSql(period)}
  GROUP BY c."id"
  ORDER BY c."sortOrder", c."createdAt"`;

// Months with no sold booking are left out.
export const soldByMonth = (period) => prisma.$queryRaw`
  SELECT to_char(b."startDate", 'YYYY-MM') AS "month", COUNT(*)::int AS "bookings", SUM(b."totalPrice") AS "revenue"
  FROM "Booking" b
  WHERE ${SOLD_SQL} AND ${inPeriodSql(period)}
  GROUP BY 1`;

export const revenueByPaymentMethod = (period) =>
  prisma.booking.groupBy({
    by: ['paymentMethod'],
    where: { ...SOLD, ...inPeriod(period) },
    _sum: { totalPrice: true },
    orderBy: { paymentMethod: 'asc' },
  });

export const topItems = (period, limit) => prisma.$queryRaw`
  SELECT i."id" AS "itemId", i."name", h."name" AS "hotelName", COUNT(*)::int AS "bookings", SUM(b."totalPrice") AS "revenue"
  FROM "Booking" b
  JOIN "Item" i ON i."id" = b."itemId"
  LEFT JOIN "Hotel" h ON h."id" = i."hotelId"
  WHERE ${SOLD_SQL} AND ${inPeriodSql(period)}
  GROUP BY i."id", h."id"
  ORDER BY "bookings" DESC, "revenue" DESC, i."id"
  LIMIT ${limit}`;

export const countByNationality = (period) =>
  prisma.booking.groupBy({
    by: ['nationality'],
    where: { ...SOLD, ...inPeriod(period) },
    _count: { _all: true },
    orderBy: [{ _count: { id: 'desc' } }, { nationality: 'asc' }],
  });

// Nights per apartment and room type. Unlike the queries above, a stay counts by its nights
// inside the period, wherever it starts or ends. LEAST and GREATEST skip NULLs, so an item
// without availableFrom / availableTo is open for the whole period.
export const occupancy = ({ start, end }) => prisma.$queryRaw`
  WITH booked AS (
    SELECT b."itemId",
           SUM((LEAST(b."endDate", ${end}::date) - GREATEST(b."startDate", ${start}::date)) * b."quantity")::int AS "nights"
    FROM "Booking" b
    WHERE ${SOLD_SQL} AND b."startDate" < ${end}::date AND b."endDate" > ${start}::date
    GROUP BY b."itemId"
  )
  SELECT i."id" AS "itemId", i."name", h."name" AS "hotelName",
         COALESCE(booked."nights", 0) AS "bookedNights",
         i."stockQuantity" * GREATEST(0, LEAST(i."availableTo", ${end}::date) - GREATEST(i."availableFrom", ${start}::date)) AS "availableNights"
  FROM "Item" i
  JOIN "Category" c ON c."id" = i."categoryId"
  LEFT JOIN "Hotel" h ON h."id" = i."hotelId"
  LEFT JOIN booked ON booked."itemId" = i."id"
  WHERE c."bookingMode" IN ('STOCK', 'UNIT') AND (i."archivedAt" IS NULL OR booked."nights" > 0)
  ORDER BY c."sortOrder", i."sortOrder", i."createdAt"`;

export const averageApprovedRating = async () =>
  (await prisma.review.aggregate({ where: { status: 'APPROVED' }, _avg: { rating: true } }))._avg.rating;

// ── CSV ──

export const listBookings = (period, status) =>
  prisma.booking.findMany({
    where: { status, ...inPeriod(period) },
    orderBy: [{ startDate: 'asc' }, { seq: 'asc' }],
    include: { item: { select: { name: true, category: { select: { slug: true } } } } },
  });
