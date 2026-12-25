import { prisma } from '../db/prisma.js';

// Data access for the media library and the photo lists of items and hotels.

const USES = { _count: { select: { items: true, hotels: true, categories: true } } };

export const findById = (id, db = prisma) => db.media.findUnique({ where: { id }, include: USES });

// The ids among `ids` that exist.
export const existingIds = async (ids, db = prisma) =>
  new Set((await db.media.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((row) => row.id));

// Newest first. Returns [rows, total].
export const list = ({ kind, skip, take }) =>
  prisma.$transaction([
    prisma.media.findMany({ where: { kind }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip, take, include: USES }),
    prisma.media.count({ where: { kind } }),
  ]);

export const create = (data) => prisma.media.create({ data, include: USES });
export const update = (id, data) => prisma.media.update({ where: { id }, data, include: USES });
export const remove = (id) => prisma.media.delete({ where: { id } });

// ── Photo lists (ItemMedia, HotelMedia) ──────────────────────────────────────────────────

const LINK_TABLES = { item: ['itemMedia', 'itemId'], hotel: ['hotelMedia', 'hotelId'] };

export const listLinks = (owner, ownerId, db = prisma) => {
  const [table, key] = LINK_TABLES[owner];
  return db[table].findMany({ where: { [key]: ownerId }, orderBy: { sortOrder: 'asc' }, include: { media: true } });
};

// Replaces the owner's whole photo list with `links` ([{ mediaId, sortOrder, isCover }]).
export async function replaceLinks(owner, ownerId, links, tx) {
  const [table, key] = LINK_TABLES[owner];
  await tx[table].deleteMany({ where: { [key]: ownerId } });
  await tx[table].createMany({ data: links.map((link) => ({ ...link, [key]: ownerId })) });
}
