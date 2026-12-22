import { prisma } from '../db/prisma.js';
import { withDbNulls } from './catalogQueries.js';

// Start times of an activity (TimeSlot table).

const ORDER = [{ sortOrder: 'asc' }, { startTime: 'asc' }];

export const listForItem = (itemId) => prisma.timeSlot.findMany({ where: { itemId }, orderBy: ORDER });
export const findById = (id) => prisma.timeSlot.findUnique({ where: { id } });

// Another active slot of the item starting at `startTime`.
export const findActiveAt = (itemId, startTime, exceptId) =>
  prisma.timeSlot.findFirst({ where: { itemId, startTime, active: true, id: exceptId ? { not: exceptId } : undefined } });

export const countBookings = (id) => prisma.booking.count({ where: { timeSlotId: id } });
export const create = (data) => prisma.timeSlot.create({ data: withDbNulls(data, ['label']) });
export const update = (id, data) => prisma.timeSlot.update({ where: { id }, data: withDbNulls(data, ['label']) });
export const remove = (id) => prisma.timeSlot.delete({ where: { id } });
