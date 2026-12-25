import * as blockModel from '../models/availabilityBlock.model.js';
import * as bookingModel from '../models/booking.model.js';
import { inSeason, nightlyAvailability, remainingPlaces, unitsTaken } from '../utils/availability.js';
import { addDays, cairoTime, cairoToday, eachNight, nightsBetween, parseDateOnly } from '../utils/dates.js';
import { NIGHTLY_MODES } from '../validators/itemDetails.validators.js';
import * as itemService from './item.service.js';

// How much of an item is free. Options: `now` (which pending holds still count) and `tx` (read
// inside a booking's transaction).

const isNightly = (item) => NIGHTLY_MODES.includes(item.category.bookingMode);

// Bookings and blocks of the items that touch [from, to).
async function takenIn(itemIds, { from, to }, { now = new Date(), tx } = {}) {
  const [start, end] = [parseDateOnly(from), parseDateOnly(to)];
  // One after the other: a transaction has a single connection.
  const bookings = await bookingModel.findHolding(itemIds, start, end, now, tx);
  const blocks = await blockModel.findInRange(itemIds, start, end, tx);
  return { bookings, blocks };
}

export const getNightlyAvailability = async (item, range, opts) => nightlyAvailability(item, range, await takenIn([item.id], range, opts));

// Units free for the whole stay: the fullest night decides.
export const getAvailableQuantity = async (item, range, opts) =>
  Math.min(...(await getNightlyAvailability(item, range, opts)).map((night) => night.available));

export async function getActivityRemaining(item, { date, timeSlotId }, opts) {
  const { bookings } = await takenIn([item.id], { from: date, to: addDays(date, 1) }, opts);
  return remainingPlaces(item, { date, timeSlotId }, bookings);
}

// Units a block may take on [from, to): what is left on the fullest night after bookings and the
// other blocks. The season does not matter here.
export async function getBlockableQuantity(item, { from, to }, { exceptBlockId, ...opts }) {
  const { bookings, blocks } = await takenIn([item.id], { from, to }, opts);
  const others = blocks.filter((block) => block.id !== exceptBlockId);
  return Math.max(0, Math.min(...eachNight(from, to).map((date) => item.stockQuantity - unitsTaken(bookings, date) - unitsTaken(others, date))));
}

// Units left for a booking's dates, in the unit it books (rooms, people or rides). null = no
// limit: vehicles are not counted, because the office confirms each trip (BKG-02).
export async function availableFor(item, { startDate, endDate, timeSlotId }, opts) {
  if (isNightly(item)) return getAvailableQuantity(item, { from: startDate, to: endDate }, opts);
  if (item.category.bookingMode === 'ACTIVITY') return getActivityRemaining(item, { date: startDate, timeSlotId }, opts);
  return inSeason(item, startDate) ? null : 0;
}

// GET /items/:slug/availability: one entry per day for the calendar. Past days are 0. An
// activity with time slots also gets the places left in each.
export async function getPublicCalendar(slug, range, { now = new Date() } = {}) {
  const item = await itemService.getPublic(slug);
  const today = cairoToday(now);
  const taken = await takenIn([item.id], range, { now });
  const past = ({ date, ...day }) => ({ date, ...day, available: date < today ? 0 : day.available });

  if (isNightly(item)) return nightlyAvailability(item, range, taken).map(past);
  return eachNight(range.from, range.to).map((date) => {
    if (item.category.bookingMode !== 'ACTIVITY') return past({ date, available: inSeason(item, date) ? null : 0 });
    // Every time slot is switched off: closed, not "any time".
    if (!item.timeSlots.length && item._count.timeSlots > 0) return { date, available: 0 };
    if (!item.timeSlots.length) return past({ date, available: remainingPlaces(item, { date, timeSlotId: null }, taken.bookings) });
    const slots = item.timeSlots.map((slot) => ({
      id: slot.id,
      startTime: slot.startTime,
      available: date < today || (date === today && slot.startTime <= cairoTime(now)) ? 0 : remainingPlaces(item, { date, timeSlotId: slot.id }, taken.bookings),
    }));
    const unlimited = slots.some((slot) => slot.available === null);
    return past({ date, available: unlimited ? null : slots.reduce((sum, slot) => sum + slot.available, 0), slots });
  });
}

// The items of a category page that fit the visitor's dates and party (SVCP filters). Rooms and
// apartments must be free every night, long enough a stay, with beds for everyone; other items
// only need to be in season on one of the days.
export async function filterAvailable(items, { from, to, guests }, { now = new Date() } = {}) {
  const taken = from ? await takenIn(items.map((item) => item.id), { from, to }, { now }) : null;
  const ofItem = (rows, item) => rows.filter((row) => row.itemId === item.id);
  return items.filter((item) => {
    if (!isNightly(item)) return !from || eachNight(from, to).some((date) => inSeason(item, date));
    let units = item.stockQuantity;
    if (from) {
      if (nightsBetween(from, to) < item.minNights) return false;
      const rows = { bookings: ofItem(taken.bookings, item), blocks: ofItem(taken.blocks, item) };
      units = Math.min(...nightlyAvailability(item, { from, to }, rows).map((night) => night.available));
    }
    const { maxGuests } = item.details ?? {};
    return units > 0 && (!guests || !maxGuests || maxGuests * units >= guests);
  });
}

// GET /admin/calendar: rooms and apartments with their bookings, blocks and free units per night.
export async function getAdminCalendar(items, range, { now = new Date() } = {}) {
  const taken = await takenIn(items.map((item) => item.id), range, { now });
  return items.map((item) => {
    const bookings = taken.bookings.filter((row) => row.itemId === item.id);
    const blocks = taken.blocks.filter((row) => row.itemId === item.id);
    return { item, bookings, blocks, nights: nightlyAvailability(item, range, { bookings, blocks }) };
  });
}
