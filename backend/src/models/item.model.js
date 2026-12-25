import { prisma } from '../db/prisma.js';
import { ITEM_ORDER, MEDIA_ORDER, PUBLIC_ITEM_WHERE, withDbNulls } from './catalogQueries.js';

const PART_ORDER = [{ sortOrder: 'asc' }, { createdAt: 'asc' }];
const JSON_NULLABLE = ['policy'];

const CATEGORY_SELECT = { select: { id: true, slug: true, name: true, bookingMode: true, whatsappOnly: true } };

// Everything the dashboard's item editor shows.
const ADMIN_INCLUDE = {
  category: CATEGORY_SELECT,
  hotel: { select: { id: true, slug: true, name: true } },
  media: { orderBy: MEDIA_ORDER, include: { media: true } },
  routes: { orderBy: PART_ORDER },
  timeSlots: { orderBy: [{ sortOrder: 'asc' }, { startTime: 'asc' }] },
  priceRules: { orderBy: { startDate: 'asc' } },
  blocks: { orderBy: { startDate: 'asc' } },
  _count: { select: { bookings: true } },
};

const LIST_INCLUDE = {
  category: CATEGORY_SELECT,
  hotel: { select: { id: true, slug: true, name: true } },
  media: { orderBy: MEDIA_ORDER, take: 1, include: { media: true } },
};

// A visible item with everything its public page shows. Price rules that ended before `today`
// (a Date at UTC midnight) are left out.
export const findPublicBySlug = (slug, today) =>
  prisma.item.findFirst({
    where: { slug, ...PUBLIC_ITEM_WHERE },
    include: {
      category: true,
      hotel: true,
      media: { orderBy: MEDIA_ORDER, include: { media: true } },
      routes: { where: { active: true }, orderBy: PART_ORDER },
      timeSlots: { where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { startTime: 'asc' }] },
      priceRules: { where: { endDate: { gt: today } }, orderBy: { startDate: 'asc' } },
      _count: { select: { timeSlots: true } }, // inactive ones included
    },
  });

// The dashboard list; archived items only when asked for.
export const listForAdmin = ({ categoryId, hotelId, archived }) =>
  prisma.item.findMany({
    where: { categoryId, hotelId, archivedAt: archived ? { not: null } : null },
    orderBy: ITEM_ORDER,
    include: LIST_INCLUDE,
  });

export const findById = (id, db = prisma) => db.item.findUnique({ where: { id }, include: ADMIN_INCLUDE });

// Rooms and apartments for the booking calendar. An archived one stays while it has bookings
// between the two Dates: those guests are still coming.
export const listNightly = (categoryId, start, end) =>
  prisma.item.findMany({
    where: {
      categoryId,
      category: { bookingMode: { in: ['STOCK', 'UNIT'] } },
      OR: [
        { archivedAt: null },
        { bookings: { some: { status: { in: ['PENDING', 'CONFIRMED', 'COMPLETED'] }, startDate: { lt: end }, endDate: { gt: start } } } },
      ],
    },
    orderBy: ITEM_ORDER,
    include: { category: CATEGORY_SELECT, hotel: { select: { id: true, slug: true, name: true } } },
  });

// An item with everything the price and availability of a booking depend on.
export const findForBooking = (id, db = prisma) =>
  db.item.findUnique({
    where: { id },
    include: { category: true, hotel: true, priceRules: true, routes: { where: { active: true } }, timeSlots: true },
  });

// An item with its category's booking mode, for the rules of its parts.
export const findWithMode = (id, db = prisma) =>
  db.item.findUnique({ where: { id }, select: { id: true, stockQuantity: true, category: { select: { bookingMode: true } } } });

export const slugsStartingWith = async (prefix, db = prisma) =>
  new Set((await db.item.findMany({ where: { slug: { startsWith: prefix } }, select: { slug: true } })).map((row) => row.slug));

export const create = (data, db = prisma) => db.item.create({ data: withDbNulls(data, JSON_NULLABLE), include: ADMIN_INCLUDE });

export const update = (id, data, db = prisma) => db.item.update({ where: { id }, data: withDbNulls(data, JSON_NULLABLE), include: ADMIN_INCLUDE });

export const archive = (id, db = prisma) => db.item.update({ where: { id }, data: { archivedAt: new Date() } });

export const remove = (id, db = prisma) => db.item.delete({ where: { id } });

export const countBookings = (id, db = prisma) => db.booking.count({ where: { itemId: id } });

// Locks the item row until the transaction ends, so two edits of its parts (e.g. overlapping
// price rules sent at once) run one after the other.
export const lockRow = (id, tx) => tx.$queryRaw`SELECT id FROM "Item" WHERE id = ${id} FOR UPDATE`;
