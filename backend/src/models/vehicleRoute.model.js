import { prisma } from '../db/prisma.js';

// Priced routes of a vehicle (Route table).

const ORDER = [{ sortOrder: 'asc' }, { createdAt: 'asc' }];

export const listForItem = (itemId) => prisma.route.findMany({ where: { itemId }, orderBy: ORDER });
export const findById = (id) => prisma.route.findUnique({ where: { id } });
export const create = (data) => prisma.route.create({ data });
export const update = (id, data) => prisma.route.update({ where: { id }, data });
export const remove = (id) => prisma.route.delete({ where: { id } });
