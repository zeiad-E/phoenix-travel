import { prisma } from '../db/prisma.js';
import { withDbNulls } from './catalogQueries.js';

// Start times of an activity (TimeSlot table).

const ORDER = [{ sortOrder: 'asc' }, { startTime: 'asc' }];

export const listForItem = (itemId) => prisma.timeSlot.findMany({ where: { itemId }, orderBy: ORDER });
export const findById = (id, db = prisma) => db.timeSlot.findUnique({ where: { id } });

// The item's slots starting at `startTime`, other than `exceptId`, each with its booking count.
export const listAt = (itemId, startTime, exceptId, db = prisma) =>
  db.timeSlot.findMany({
    where: { itemId, startTime, id: exceptId ? { not: exceptId } : undefined },
    select: { active: true, _count: { select: { bookings: true } } },
  });

export const countBookings = (id, db = prisma) => db.booking.count({ where: { timeSlotId: id } });
export const create = (data, db = prisma) => db.timeSlot.create({ data: withDbNulls(data, ['label']) });
export const update = (id, data, db = prisma) => db.timeSlot.update({ where: { id }, data: withDbNulls(data, ['label']) });
export const remove = (id) => prisma.timeSlot.delete({ where: { id } });
