import { prisma } from '../db/prisma.js';

// Units taken out of sale for a date range (AvailabilityBlock table).

export const listForItem = (itemId) => prisma.availabilityBlock.findMany({ where: { itemId }, orderBy: { startDate: 'asc' } });
export const findById = (id) =>
  prisma.availabilityBlock.findUnique({ where: { id }, include: { item: { select: { stockQuantity: true } } } });
export const create = (data) => prisma.availabilityBlock.create({ data });
export const update = (id, data) => prisma.availabilityBlock.update({ where: { id }, data });
export const remove = (id) => prisma.availabilityBlock.delete({ where: { id } });
