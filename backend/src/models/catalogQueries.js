import { Prisma } from '../generated/prisma/client.ts';

// Query fragments shared by the catalog models.

// What a visitor may see: active, not archived, in an active category and (for hotel rooms)
// in an active hotel.
export const PUBLIC_ITEM_WHERE = Object.freeze({
  active: true,
  archivedAt: null,
  category: { active: true },
  OR: [{ hotelId: null }, { hotel: { active: true } }],
});

// Everything an item card needs: cover photo, hotel, category and route prices.
export const ITEM_CARD_INCLUDE = Object.freeze({
  media: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 1, include: { media: true } },
  routes: { where: { active: true }, select: { price: true, active: true } },
  hotel: { select: { slug: true, name: true, active: true } },
  category: { select: { slug: true, bookingMode: true, whatsappOnly: true } },
});

export const ITEM_ORDER = Object.freeze([{ sortOrder: 'asc' }, { createdAt: 'asc' }]);

export const MEDIA_ORDER = Object.freeze([{ isCover: 'desc' }, { sortOrder: 'asc' }]);

// Prisma refuses a plain null for a nullable Json column; DbNull stores SQL NULL.
export function withDbNulls(data, jsonKeys) {
  const out = { ...data };
  for (const key of jsonKeys) if (out[key] === null) out[key] = Prisma.DbNull;
  return out;
}
