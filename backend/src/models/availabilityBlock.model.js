import { prisma } from '../db/prisma.js';

// Units taken out of sale for a date range (AvailabilityBlock table).

export const listForItem = (itemId) => prisma.availabilityBlock.findMany({ where: { itemId }, orderBy: { startDate: 'asc' } });
// Blocks of several items that touch the nights [start, end).
export const findInRange = (itemIds, start, end, db = prisma) =>
  db.availabilityBlock.findMany({ where: { itemId: { in: itemIds }, startDate: { lt: end }, endDate: { gt: start } }, orderBy: { startDate: 'asc' } });
export const findById = (id) =>
  prisma.availabilityBlock.findUnique({ where: { id }, include: { item: { select: { stockQuantity: true } } } });
export const create = (data, db = prisma) => db.availabilityBlock.create({ data });
export const update = (id, data, db = prisma) => db.availabilityBlock.update({ where: { id }, data });
export const remove = (id) => prisma.availabilityBlock.delete({ where: { id } });
