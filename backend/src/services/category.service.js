import * as categoryModel from '../models/category.model.js';
import { fromPrice } from '../utils/catalog.js';
import { conflict, notFound, unprocessable } from '../utils/httpError.js';
import { pageOf } from '../utils/pagination.js';
import { matchesText } from '../utils/search.js';
import { depositProblems } from '../validators/common.validators.js';
import { filterAvailable } from './availability.service.js';
import { checkMediaExists, invalid, isUniqueViolation, slugForNew, slugTaken } from './catalog.helpers.js';

// Service categories (SVC-01..03). Each has a booking mode that decides how its items book.

const categoryNotFound = () => notFound('CATEGORY_NOT_FOUND', 'This category does not exist.');

export const listPublic = () => categoryModel.listPublic();

// A category page: the category and one page of its visible items, filtered by text and price.
// With dates or a party size, only items that are free and big enough stay.
export async function getPublicPage(slug, { q, minPrice, maxPrice, from, to, guests, page, pageSize }) {
  const category = await categoryModel.findPublicBySlug(slug);
  if (!category) throw categoryNotFound();
  let items = category.items.filter((item) => {
    if (q && !matchesText(item.name, q)) return false;
    const price = fromPrice(item);
    if (Number(minPrice) > 0 && (!price || price.lt(minPrice))) return false;
    if (maxPrice && (!price || price.gt(maxPrice))) return false;
    return true;
  });
  if (from || guests) items = await filterAvailable(items, { from, to, guests });
  return { category, items: pageOf(items, { page, pageSize }) };
}

export const listAll = () => categoryModel.listAll();

export async function get(id) {
  const category = await categoryModel.findById(id);
  if (!category) throw categoryNotFound();
  return category;
}

function checkDeposit({ depositType, depositValue }) {
  const problems = depositProblems(depositType, depositValue);
  if (problems.length) throw invalid(problems);
}

const saving = async (write) => {
  try {
    return await write();
  } catch (err) {
    if (isUniqueViolation(err)) throw slugTaken(); // taken in the meantime
    throw err;
  }
};

export async function create(body) {
  const slug = await slugForNew({ requested: body.slug, name: body.name, slugsStartingWith: categoryModel.slugsStartingWith });
  checkDeposit({ depositType: body.depositType ?? 'NONE', depositValue: body.depositValue });
  await checkMediaExists(body.coverMediaId, 'body.coverMediaId');
  const depositValue = (body.depositType ?? 'NONE') === 'NONE' ? null : body.depositValue;
  return saving(() => categoryModel.create({ ...body, slug, depositValue }));
}

// The booking mode cannot change once the category has items (archived ones included): their
// fields and bookings were made for the old mode.
export async function update(id, changes) {
  const current = await get(id);
  if (changes.bookingMode && changes.bookingMode !== current.bookingMode && current._count.items > 0) {
    throw unprocessable('MODE_LOCKED', 'The booking mode cannot change while the category has items.');
  }
  if (changes.slug && changes.slug !== current.slug && (await categoryModel.slugsStartingWith(changes.slug)).has(changes.slug)) {
    throw slugTaken();
  }
  const depositType = changes.depositType ?? current.depositType;
  const depositValue = depositType === 'NONE' ? null : (changes.depositValue !== undefined ? changes.depositValue : current.depositValue);
  checkDeposit({ depositType, depositValue });
  await checkMediaExists(changes.coverMediaId, 'body.coverMediaId');
  return saving(() => categoryModel.update(id, { ...changes, depositValue }));
}

// Only an empty category can be deleted; move or delete its items first.
export async function remove(id) {
  await get(id);
  if ((await categoryModel.countItems(id)) > 0) {
    throw conflict('CATEGORY_NOT_EMPTY', 'This category still has items. Move or delete them first, or hide the category.');
  }
  await categoryModel.remove(id);
}
