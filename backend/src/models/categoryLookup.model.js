import { prisma } from '../db/prisma.js';

// Small lookups the item service needs about other records.

export const findCategoryMode = (id) => prisma.category.findUnique({ where: { id }, select: { id: true, bookingMode: true } });

export const hotelExists = async (id) => Boolean(await prisma.hotel.findUnique({ where: { id }, select: { id: true } }));
