import { prisma } from '../db/prisma.js';

// Period prices that override an item's nightly base price (PriceRule table).

export const listForItem = (itemId) => prisma.priceRule.findMany({ where: { itemId }, orderBy: { startDate: 'asc' } });
export const findById = (id) => prisma.priceRule.findUnique({ where: { id } });

// A rule of the item whose [startDate, endDate) overlaps [start, end), other than `exceptId`.
export const findOverlapping = (itemId, start, end, exceptId, db = prisma) =>
  db.priceRule.findFirst({
    where: { itemId, startDate: { lt: end }, endDate: { gt: start }, id: exceptId ? { not: exceptId } : undefined },
  });

export const create = (data, db = prisma) => db.priceRule.create({ data });
export const update = (id, data, db = prisma) => db.priceRule.update({ where: { id }, data });
export const remove = (id) => prisma.priceRule.delete({ where: { id } });
