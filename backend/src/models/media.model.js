import { prisma } from '../db/prisma.js';

// Data access for the media library.

export const findById = (id, db = prisma) => db.media.findUnique({ where: { id } });

// The ids among `ids` that exist.
export const existingIds = async (ids, db = prisma) =>
  new Set((await db.media.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((row) => row.id));
