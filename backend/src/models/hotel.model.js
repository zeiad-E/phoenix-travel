import { prisma } from '../db/prisma.js';
import { ITEM_CARD_INCLUDE, ITEM_ORDER, PUBLIC_ITEM_WHERE } from './catalogQueries.js';

const ORDER = [{ sortOrder: 'asc' }, { createdAt: 'asc' }];
const MEDIA_ORDER = [{ isCover: 'desc' }, { sortOrder: 'asc' }];
const ADMIN_INCLUDE = { media: { orderBy: MEDIA_ORDER, include: { media: true } }, _count: { select: { items: true } } };

// Active hotels with their cover and the prices of their visible rooms.
export const listPublic = () =>
  prisma.hotel.findMany({
    where: { active: true },
    orderBy: ORDER,
    include: {
      media: { orderBy: MEDIA_ORDER, take: 1, include: { media: true } },
      items: { where: PUBLIC_ITEM_WHERE, select: { basePrice: true, routes: ITEM_CARD_INCLUDE.routes } },
    },
  });

// An active hotel with its photos and visible room types.
export const findPublicBySlug = (slug) =>
  prisma.hotel.findFirst({
    where: { slug, active: true },
    include: {
      media: { orderBy: MEDIA_ORDER, include: { media: true } },
      items: { where: PUBLIC_ITEM_WHERE, orderBy: ITEM_ORDER, include: ITEM_CARD_INCLUDE },
    },
  });

export const listAll = () => prisma.hotel.findMany({ orderBy: ORDER, include: ADMIN_INCLUDE });

export const findById = (id, db = prisma) => db.hotel.findUnique({ where: { id }, include: ADMIN_INCLUDE });

export const slugsStartingWith = async (prefix, db = prisma) =>
  new Set((await db.hotel.findMany({ where: { slug: { startsWith: prefix } }, select: { slug: true } })).map((row) => row.slug));

export const create = (data, db = prisma) => db.hotel.create({ data, include: ADMIN_INCLUDE });

export const update = (id, data, db = prisma) => db.hotel.update({ where: { id }, data, include: ADMIN_INCLUDE });

export const remove = (id, db = prisma) => db.hotel.delete({ where: { id } });

export const countItems = (id, db = prisma) => db.item.count({ where: { hotelId: id } });
