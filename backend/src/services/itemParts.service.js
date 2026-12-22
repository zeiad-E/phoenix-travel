import * as itemModel from '../models/item.model.js';
import * as blockModel from '../models/availabilityBlock.model.js';
import * as priceRuleModel from '../models/priceRule.model.js';
import * as slotModel from '../models/timeSlot.model.js';
import * as routeModel from '../models/vehicleRoute.model.js';
import { transaction } from '../models/transaction.js';
import { parseDateOnly } from '../utils/dates.js';
import { conflict, notFound, unprocessable } from '../utils/httpError.js';
import { NIGHTLY_MODES } from '../validators/itemDetails.validators.js';
import { invalid } from './catalog.helpers.js';

// The parts of an item that depend on its booking mode: a vehicle's routes, an activity's time
// slots, and a room's or apartment's period prices and blocked dates.

const PART_MODES = { routes: ['ROUTE'], slots: ['ACTIVITY'], priceRules: NIGHTLY_MODES, blocks: NIGHTLY_MODES };
const PART_NAMES = { routes: 'Routes', slots: 'Time slots', priceRules: 'Period prices', blocks: 'Blocked dates' };

// The item, if it exists and its mode takes this kind of part.
async function itemFor(itemId, part) {
  const item = await itemModel.findWithMode(itemId);
  if (!item) throw notFound('ITEM_NOT_FOUND', 'This item does not exist.');
  if (!PART_MODES[part].includes(item.category.bookingMode)) {
    throw unprocessable('WRONG_BOOKING_MODE', `${PART_NAMES[part]} do not apply to items of a ${item.category.bookingMode} category.`);
  }
  return item;
}

async function found(row, code, message) {
  if (!row) throw notFound(code, message);
  return row;
}

// [start, end) must hold at least one night.
function checkRange(startDate, endDate) {
  if (startDate >= endDate) throw invalid([{ path: 'body.endDate', message: 'must be after startDate' }]);
}

const withDates = (body) => ({
  ...body,
  ...(body.startDate && { startDate: parseDateOnly(body.startDate) }),
  ...(body.endDate && { endDate: parseDateOnly(body.endDate) }),
});

// ── Vehicle routes ───────────────────────────────────────────────────────────────────────

const findRoute = async (id) => found(await routeModel.findById(id), 'ROUTE_NOT_FOUND', 'This route does not exist.');

export async function listRoutes(itemId) {
  await itemFor(itemId, 'routes');
  return routeModel.listForItem(itemId);
}
export async function createRoute(itemId, body) {
  await itemFor(itemId, 'routes');
  return routeModel.create({ ...body, itemId });
}
export async function updateRoute(id, changes) {
  await findRoute(id);
  return routeModel.update(id, changes);
}
// Bookings of a deleted route keep their snapshot; their routeId becomes null.
export async function removeRoute(id) {
  await findRoute(id);
  await routeModel.remove(id);
}

// ── Time slots ───────────────────────────────────────────────────────────────────────────

const findSlot = async (id) => found(await slotModel.findById(id), 'SLOT_NOT_FOUND', 'This time slot does not exist.');

async function checkSlotTime(itemId, startTime, exceptId) {
  if (await slotModel.findActiveAt(itemId, startTime, exceptId)) {
    throw conflict('SLOT_TIME_TAKEN', 'Another active time slot of this item starts at the same time.');
  }
}

export async function listSlots(itemId) {
  await itemFor(itemId, 'slots');
  return slotModel.listForItem(itemId);
}
export async function createSlot(itemId, body) {
  await itemFor(itemId, 'slots');
  if (body.active !== false) await checkSlotTime(itemId, body.startTime);
  return slotModel.create({ ...body, itemId });
}
export async function updateSlot(id, changes) {
  const slot = await findSlot(id);
  const final = { ...slot, ...changes };
  if (final.active && (changes.startTime || changes.active)) await checkSlotTime(slot.itemId, final.startTime, id);
  return slotModel.update(id, changes);
}
// A slot people booked stays (deactivate it instead): their booking points to it.
export async function removeSlot(id) {
  await findSlot(id);
  if ((await slotModel.countBookings(id)) > 0) {
    throw conflict('SLOT_HAS_BOOKINGS', 'This time slot has bookings. Deactivate it instead of deleting it.');
  }
  await slotModel.remove(id);
}

// ── Period prices ────────────────────────────────────────────────────────────────────────

const findPriceRule = async (id) => found(await priceRuleModel.findById(id), 'PRICE_RULE_NOT_FOUND', 'This period price does not exist.');

// Rules of one item never overlap, so a night has at most one price. The item row is locked while
// checking, so two rules sent at the same moment cannot both pass the check.
function saveRule(itemId, rule, exceptId, write) {
  checkRange(rule.startDate, rule.endDate);
  return transaction(async (tx) => {
    await itemModel.lockRow(itemId, tx);
    if (await priceRuleModel.findOverlapping(itemId, rule.startDate, rule.endDate, exceptId, tx)) {
      throw conflict('PRICE_RULE_OVERLAP', 'These dates overlap another period price of this item.');
    }
    return write(tx);
  });
}

export async function listPriceRules(itemId) {
  await itemFor(itemId, 'priceRules');
  return priceRuleModel.listForItem(itemId);
}
export async function createPriceRule(itemId, body) {
  await itemFor(itemId, 'priceRules');
  const data = { ...withDates(body), itemId };
  return saveRule(itemId, data, undefined, (tx) => priceRuleModel.create(data, tx));
}
export async function updatePriceRule(id, body) {
  const rule = await findPriceRule(id);
  const changes = withDates(body);
  return saveRule(rule.itemId, { ...rule, ...changes }, id, (tx) => priceRuleModel.update(id, changes, tx));
}
export async function removePriceRule(id) {
  await findPriceRule(id);
  await priceRuleModel.remove(id);
}

// ── Blocked dates ────────────────────────────────────────────────────────────────────────

const findBlock = async (id) => found(await blockModel.findById(id), 'BLOCK_NOT_FOUND', 'This block does not exist.');

function checkQuantity(quantity, stockQuantity) {
  if (quantity > stockQuantity) {
    throw unprocessable('BLOCK_EXCEEDS_STOCK', `Only ${stockQuantity} unit(s) of this item exist.`, [
      { path: 'body.quantity', message: `must be at most ${stockQuantity}` },
    ]);
  }
}

export async function listBlocks(itemId) {
  await itemFor(itemId, 'blocks');
  return blockModel.listForItem(itemId);
}
export async function createBlock(itemId, body) {
  const item = await itemFor(itemId, 'blocks');
  const data = { quantity: 1, ...withDates(body), itemId };
  checkRange(data.startDate, data.endDate);
  checkQuantity(data.quantity, item.stockQuantity);
  return blockModel.create(data);
}
export async function updateBlock(id, body) {
  const { item, ...block } = await findBlock(id);
  const changes = withDates(body);
  const final = { ...block, ...changes };
  checkRange(final.startDate, final.endDate);
  checkQuantity(final.quantity, item.stockQuantity);
  return blockModel.update(id, changes);
}
export async function removeBlock(id) {
  await findBlock(id);
  await blockModel.remove(id);
}
