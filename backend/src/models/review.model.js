import { prisma } from '../db/prisma.js';
import { PUBLIC_ITEM_WHERE } from './catalogQueries.js';

const NEWEST_FIRST = [{ createdAt: 'desc' }, { id: 'desc' }];
const CATEGORY_REF = { select: { id: true, slug: true, name: true, active: true } };
const INCLUDE = { item: { select: { id: true, slug: true, name: true } }, category: CATEGORY_REF };

// One page of reviews, newest first. Returns [rows, total].
const page = ({ where, skip, take }) =>
  prisma.$transaction([
    prisma.review.findMany({ where, orderBy: NEWEST_FIRST, skip, take, include: INCLUDE }),
    prisma.review.count({ where }),
  ]);

// Visitors only ever see approved reviews, featured or not.
export const listApproved = ({ featured, skip, take }) => page({ where: { status: 'APPROVED', featured }, skip, take });

export const listForAdmin = ({ status, skip, take }) => page({ where: { status }, skip, take });

// How many approved reviews gave each rating: [{ rating, _count }].
export const countApprovedByRating = () => prisma.review.groupBy({ by: ['rating'], where: { status: 'APPROVED' }, _count: true });

// The items among `ids` that visitors can see, with their category: Map of id → item.
export const visibleItems = async (ids) =>
  new Map(
    (
      await prisma.item.findMany({
        where: { id: { in: ids }, ...PUBLIC_ITEM_WHERE },
        select: { id: true, slug: true, name: true, category: CATEGORY_REF },
      })
    ).map((item) => [item.id, item]),
  );

export const findById = (id, db = prisma) => db.review.findUnique({ where: { id }, include: INCLUDE });

export const create = (data, db = prisma) => db.review.create({ data });

export const update = (id, data, db = prisma) => db.review.update({ where: { id }, data, include: INCLUDE });

export const remove = (id, db = prisma) => db.review.delete({ where: { id } });
