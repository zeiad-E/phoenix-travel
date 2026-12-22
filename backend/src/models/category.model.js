import { prisma } from '../db/prisma.js';
import { ITEM_CARD_INCLUDE, ITEM_ORDER, PUBLIC_ITEM_WHERE } from './catalogQueries.js';

const ORDER = [{ sortOrder: 'asc' }, { createdAt: 'asc' }];
const ADMIN_INCLUDE = { coverMedia: true, _count: { select: { items: true } } };

// Active categories with their cover and the prices of their visible items ("from" price).
export const listPublic = () =>
  prisma.category.findMany({
    where: { active: true },
    orderBy: ORDER,
    include: { coverMedia: true, items: { where: PUBLIC_ITEM_WHERE, select: { basePrice: true, routes: ITEM_CARD_INCLUDE.routes } } },
  });

// An active category with every visible item (a category holds tens of items, not thousands).
export const findPublicBySlug = (slug) =>
  prisma.category.findFirst({
    where: { slug, active: true },
    include: { coverMedia: true, items: { where: PUBLIC_ITEM_WHERE, orderBy: ITEM_ORDER, include: ITEM_CARD_INCLUDE } },
  });

export const listAll = () => prisma.category.findMany({ orderBy: ORDER, include: ADMIN_INCLUDE });

export const findById = (id, db = prisma) => db.category.findUnique({ where: { id }, include: ADMIN_INCLUDE });

export const slugsStartingWith = async (prefix, db = prisma) =>
  new Set((await db.category.findMany({ where: { slug: { startsWith: prefix } }, select: { slug: true } })).map((row) => row.slug));

export const create = (data, db = prisma) => db.category.create({ data, include: ADMIN_INCLUDE });

export const update = (id, data, db = prisma) => db.category.update({ where: { id }, data, include: ADMIN_INCLUDE });

export const remove = (id, db = prisma) => db.category.delete({ where: { id } });

export const countItems = (id, db = prisma) => db.item.count({ where: { categoryId: id } });
