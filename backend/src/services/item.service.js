import * as itemModel from '../models/item.model.js';
import * as lookups from '../models/categoryLookup.model.js';
import { cairoToday, parseDateOnly } from '../utils/dates.js';
import { notFound } from '../utils/httpError.js';
import { pageOf } from '../utils/pagination.js';
import { matchesText } from '../utils/search.js';
import { nextFreeSlug } from '../utils/slug.js';
import { depositProblems } from '../validators/common.validators.js';
import { PRICE_UNITS_BY_MODE, detailsSchemaFor } from '../validators/itemDetails.validators.js';
import { invalid, isUniqueViolation, slugForNew, slugTaken } from './catalog.helpers.js';

// Bookable things: apartments, room types, vehicles, trips and tickets. The category's booking
// mode decides which fields apply; the rules below check them on the item's final values.

const itemNotFound = () => notFound('ITEM_NOT_FOUND', 'This item does not exist.');
const DATE_FIELDS = ['availableFrom', 'availableTo'];

export async function getPublic(slug) {
  const item = await itemModel.findPublicBySlug(slug, parseDateOnly(cairoToday()));
  if (!item) throw itemNotFound();
  return item;
}

// The dashboard list. Text search runs over the filtered rows (tens to a few hundred items).
export async function listForAdmin({ categoryId, hotelId, archived, q, page, pageSize }) {
  const items = await itemModel.listForAdmin({ categoryId, hotelId, archived });
  return pageOf(q ? items.filter((item) => matchesText(item.name, q)) : items, { page, pageSize });
}

export async function get(id) {
  const item = await itemModel.findById(id);
  if (!item) throw itemNotFound();
  return item;
}

// Problems with the item's final values (current merged with the changes) for its mode.
async function modeProblems(mode, final, changes) {
  const problems = [];
  const add = (field, message) => problems.push({ path: `body.${field}`, message });

  if (mode === 'STOCK' && !final.hotelId) add('hotelId', 'is required for a hotel room type');
  if (mode !== 'STOCK' && final.hotelId) add('hotelId', 'only hotel room types belong to a hotel');
  if (changes.hotelId && !(await lookups.hotelExists(changes.hotelId))) add('hotelId', 'no hotel with this id');

  if (!PRICE_UNITS_BY_MODE[mode].includes(final.priceUnit)) {
    add('priceUnit', `must be one of ${PRICE_UNITS_BY_MODE[mode].join(', ')} for this category`);
  }
  if (mode === 'ROUTE' && final.basePrice !== null && final.basePrice !== undefined) {
    add('basePrice', 'a vehicle has no base price: set the price of each route');
  }
  if (mode !== 'ACTIVITY' && final.capacity !== null && final.capacity !== undefined) add('capacity', 'only activities have a capacity');
  if (final.availableFrom && final.availableTo && final.availableFrom >= final.availableTo) {
    add('availableTo', 'must be after availableFrom');
  }
  if (final.depositType) problems.push(...depositProblems(final.depositType, final.depositValue));

  if (changes.details !== undefined) {
    const parsed = detailsSchemaFor(mode).safeParse(changes.details);
    if (parsed.success) changes.details = parsed.data;
    else for (const issue of parsed.error.issues) problems.push({ path: ['body', 'details', ...issue.path].join('.'), message: issue.message });
  }
  return problems;
}

// Body values → column values: dates as Dates, a deposit amount only with a FIXED/PERCENT type,
// a single unit for an apartment.
function toColumns(mode, changes, final) {
  const data = { ...changes };
  for (const field of DATE_FIELDS) if (typeof data[field] === 'string') data[field] = parseDateOnly(data[field]);
  if ('depositType' in data || 'depositValue' in data) {
    data.depositValue = !final.depositType || final.depositType === 'NONE' ? null : final.depositValue;
  }
  if (mode === 'UNIT') data.stockQuantity = 1;
  return data;
}

const saving = async (write) => {
  try {
    return await write();
  } catch (err) {
    if (isUniqueViolation(err)) throw slugTaken();
    throw err;
  }
};

async function categoryMode(categoryId) {
  const category = await lookups.findCategoryMode(categoryId);
  if (!category) throw invalid([{ path: 'body.categoryId', message: 'no category with this id' }]);
  return category.bookingMode;
}

export async function create(body) {
  const mode = await categoryMode(body.categoryId);
  const changes = { ...body, priceUnit: body.priceUnit ?? PRICE_UNITS_BY_MODE[mode][0], details: body.details ?? {} };
  const problems = await modeProblems(mode, changes, changes);
  if (problems.length) throw invalid(problems);
  const slug = await slugForNew({ requested: body.slug, name: body.name, slugsStartingWith: itemModel.slugsStartingWith });
  return saving(() => itemModel.create({ ...toColumns(mode, changes, changes), slug }));
}

// A PATCH: send only what changes. `details` is replaced whole. The category may change only to
// one with the same booking mode (bookings and parts were made for that mode).
export async function update(id, body) {
  const current = await get(id);
  const mode = current.category.bookingMode;
  const changes = { ...body };
  if (changes.categoryId && changes.categoryId !== current.categoryId && (await categoryMode(changes.categoryId)) !== mode) {
    throw invalid([{ path: 'body.categoryId', message: 'must be a category with the same booking mode' }]);
  }
  if (changes.slug && changes.slug !== current.slug && (await itemModel.slugsStartingWith(changes.slug)).has(changes.slug)) {
    throw slugTaken();
  }
  const final = {
    ...current,
    availableFrom: current.availableFrom?.toISOString().slice(0, 10) ?? null,
    availableTo: current.availableTo?.toISOString().slice(0, 10) ?? null,
    ...changes,
  };
  const problems = await modeProblems(mode, final, changes);
  if (problems.length) throw invalid(problems);
  return saving(() => itemModel.update(id, toColumns(mode, changes, final)));
}

// An item someone booked is archived (hidden, kept for its bookings); otherwise deleted with
// its photos links, routes, slots, prices and blocks. Returns { archived } for the controller.
export async function remove(id) {
  await get(id);
  if ((await itemModel.countBookings(id)) > 0) {
    await itemModel.archive(id);
    return { archived: true };
  }
  await itemModel.remove(id);
  return { archived: false };
}

// A hidden copy with the same photos, routes, slots and period prices (not blocks, which are
// about the original's real units), to edit into a similar item.
export async function duplicate(id) {
  const source = await get(id);
  const base = `${source.slug.slice(0, 70)}-copy`;
  const slug = nextFreeSlug(base, await itemModel.slugsStartingWith(base));
  const copy = (rows, pick) => ({ create: rows.map(pick) });
  const {
    id: _id, slug: _slug, category: _c, hotel: _h, media, routes, timeSlots, priceRules, blocks: _b, _count, createdAt: _ca, updatedAt: _ua,
    ...fields
  } = source;
  return saving(() =>
    itemModel.create({
      ...fields,
      slug,
      name: { ...source.name, en: `${source.name.en} (copy)`, ar: `${source.name.ar} (نسخة)` },
      active: false,
      featured: false,
      archivedAt: null,
      media: copy(media, ({ mediaId, sortOrder, isCover }) => ({ mediaId, sortOrder, isCover })),
      routes: copy(routes, ({ from, to, price, roundTripPrice, active, sortOrder }) => ({ from, to, price, roundTripPrice, active, sortOrder })),
      timeSlots: copy(timeSlots, ({ startTime, label, active, sortOrder }) => ({ startTime, label: label ?? undefined, active, sortOrder })),
      priceRules: copy(priceRules, ({ startDate, endDate, price, label }) => ({ startDate, endDate, price, label })),
    }),
  );
}
