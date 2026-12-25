import * as bookingModel from '../models/booking.model.js';
import * as itemModel from '../models/item.model.js';
import { transaction } from '../models/transaction.js';
import { isBookable } from '../utils/catalog.js';
import { cairoTime, cairoToday, parseDateOnly } from '../utils/dates.js';
import { conflict, notFound, unprocessable } from '../utils/httpError.js';
import { pageArgs } from '../utils/pagination.js';
import { NIGHTLY_MODES } from '../validators/itemDetails.validators.js';
import * as availability from './availability.service.js';
import { invalid } from './catalog.helpers.js';
import { requireEnabledProvider } from './payments/index.js';
import { quote } from './pricing.service.js';
import * as settingsService from './settings.service.js';

// Bookings (BKG-*). A new booking is PENDING and holds its dates until an admin confirms it or
// the hold runs out. Everything that takes or keeps dates runs under a lock on the item's row, so
// two people can never get the last room.

const HOUR_MS = 60 * 60 * 1000;

// ── What is being booked ─────────────────────────────────────────────────────────────────

// Visitors book what the site shows as bookable. An admin may also enter a booking for a hidden
// or WhatsApp-only item (that is what manual bookings are for, BKG-04), but not for an archived
// one or one without a price.
function checkBookable(item, source) {
  const { category, hotel } = item;
  const visible = item.active && category.active && (!hotel || hotel.active);
  const allowed =
    source === 'ADMIN'
      ? isBookable({ ...item, whatsappOnly: false }, { ...category, whatsappOnly: false })
      : visible && isBookable(item, category);
  if (item.archivedAt || !allowed) {
    throw unprocessable('BOOKING_NOT_ALLOWED', 'This cannot be booked online. Please contact us on WhatsApp.');
  }
}

// The fields that matter for the item's booking mode; the others are cleared. `quantity` becomes
// the units taken: rooms, vehicles, rides, or people for a trip sold per person.
function selectionFor(item, input) {
  const { startDate, endDate, adults, children } = input;
  const mode = item.category.bookingMode;
  const base = { startDate, endDate: null, quantity: input.quantity, adults, children, timeSlotId: null, routeId: null, roundTrip: false, pickupAddress: null, pickupTime: null };

  if (NIGHTLY_MODES.includes(mode)) {
    if (!endDate) throw invalid([{ path: 'body.endDate', message: 'is required: the check-out date' }]);
    return { ...base, endDate };
  }
  if (mode === 'ACTIVITY') {
    const open = item.timeSlots.filter((row) => row.active);
    if (item.timeSlots.length && !open.length) throw unprocessable('BOOKING_NOT_ALLOWED', 'This activity has no departures right now.');
    const slot = open.find((row) => row.id === input.timeSlotId);
    if ((open.length || input.timeSlotId) && !slot) throw invalid([{ path: 'body.timeSlotId', message: 'choose one of the item’s time slots' }]);
    return { ...base, timeSlotId: slot?.id ?? null, quantity: item.priceUnit === 'PER_RIDE' ? input.quantity : adults + children };
  }
  if (!item.routes.some((row) => row.id === input.routeId)) throw invalid([{ path: 'body.routeId', message: 'choose one of the vehicle’s routes' }]);
  return { ...base, routeId: input.routeId, roundTrip: input.roundTrip, pickupAddress: input.pickupAddress ?? null, pickupTime: input.pickupTime ?? null };
}

// A trip booked for today must still be ahead.
function checkNotLeft(item, { timeSlotId, pickupTime }, time) {
  const slot = item.timeSlots.find((row) => row.id === timeSlotId);
  if (slot && slot.startTime <= time) throw invalid([{ path: 'body.timeSlotId', message: 'has already left today' }]);
  if (pickupTime && pickupTime <= time) throw invalid([{ path: 'body.pickupTime', message: 'has already passed today' }]);
}

async function prepare(input, { source, now, tx }) {
  const item = await itemModel.findForBooking(input.itemId, tx);
  if (!item) throw notFound('ITEM_NOT_FOUND', 'This item does not exist.');
  checkBookable(item, source);
  if (source === 'WEBSITE' && input.startDate < cairoToday(now)) throw invalid([{ path: 'body.startDate', message: 'is in the past' }]);
  const selection = selectionFor(item, input);
  if (source === 'WEBSITE' && input.startDate === cairoToday(now)) checkNotLeft(item, selection, cairoTime(now));
  const price = quote(item, selection);
  const available = await availability.availableFor(item, selection, { now, tx });
  return { item, selection, price, available, enough: available === null || available >= selection.quantity };
}

// POST /bookings/quote: the price, and whether the dates are free right now.
export async function getQuote(input, { now = new Date() } = {}) {
  const { price, available, enough } = await prepare(input, { source: 'WEBSITE', now });
  return { ...price, available, canBook: enough };
}

// ── Creating ─────────────────────────────────────────────────────────────────────────────

// What the item was when it was booked, so later edits do not change old bookings (BKG-05).
function snapshotOf(item, selection) {
  const route = item.routes.find((row) => row.id === selection.routeId);
  const slot = item.timeSlots.find((row) => row.id === selection.timeSlotId);
  return {
    name: item.name,
    categorySlug: item.category.slug,
    bookingMode: item.category.bookingMode,
    priceUnit: item.priceUnit,
    ...(item.hotel && { hotelName: item.hotel.name }),
    ...(route && { route: { from: route.from, to: route.to } }),
    ...(slot && { timeSlot: { startTime: slot.startTime, label: slot.label } }),
  };
}

export async function createBooking(input, { source, adminId = null, now = new Date() }) {
  const settings = await settingsService.getAll();
  const method = input.paymentMethod ?? 'CASH';
  const provider = requireEnabledProvider(method, settings);
  const confirmed = source === 'ADMIN' && input.status === 'CONFIRMED';

  const booking = await transaction(async (tx) => {
    await itemModel.lockRow(input.itemId, tx); // bookings of one item run one after another
    const { item, selection, price, available, enough } = await prepare(input, { source, now, tx });
    if (!enough) throw conflict('BOOKING_UNAVAILABLE', 'These dates are no longer available.', { available });

    const seq = await bookingModel.nextSeq(tx);
    return bookingModel.create(
      {
        ...selection,
        startDate: parseDateOnly(selection.startDate),
        endDate: selection.endDate && parseDateOnly(selection.endDate),
        seq,
        reference: `PX-${cairoToday(now).slice(0, 4)}-${String(seq).padStart(5, '0')}`,
        itemId: item.id,
        source,
        status: confirmed ? 'CONFIRMED' : 'PENDING',
        holdExpiresAt: confirmed ? null : new Date(now.getTime() + settings['booking.holdHours'] * HOUR_MS),
        confirmedAt: confirmed ? now : null,
        createdByAdminId: adminId,
        statusChangedByAdminId: confirmed ? adminId : null,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        phoneIsWhatsapp: input.phoneIsWhatsapp,
        customerEmail: input.customerEmail || null,
        nationality: input.nationality ?? null,
        notes: input.notes || null,
        internalNotes: input.internalNotes || null,
        itemSnapshot: snapshotOf(item, selection),
        priceBreakdown: price,
        totalPrice: price.total,
        depositAmount: price.deposit,
        paymentMethod: method,
      },
      tx,
    );
  });
  return { booking, payment: await provider.start(booking), whatsapp: settings['contact.whatsapp'] };
}

// Marks pending bookings whose hold ran out. Their dates are already free by then: availability
// ignores a hold the moment it ends.
export const expireStaleHolds = (now = new Date()) => bookingModel.expirePending(now);

// ── Managing ─────────────────────────────────────────────────────────────────────────────

const TRANSITIONS = { PENDING: ['CONFIRMED', 'CANCELLED'], CONFIRMED: ['COMPLETED', 'CANCELLED', 'NO_SHOW'] };

const bookingNotFound = () => notFound('BOOKING_NOT_FOUND', 'This booking does not exist.');

export async function list({ page, pageSize, from, to, ...filters }) {
  const dates = { from: from && parseDateOnly(from), to: to && parseDateOnly(to) };
  const [data, total] = await bookingModel.list({ ...filters, ...dates, ...pageArgs({ page, pageSize }) });
  return { data, meta: { page, pageSize, total } };
}

export async function get(id) {
  const booking = await bookingModel.findById(id);
  if (!booking) throw bookingNotFound();
  return booking;
}

// Changes a booking under its item's lock. The booking is read again after the lock, and one
// whose hold has run out counts as EXPIRED, since its dates may already belong to someone else.
async function changeLocked(id, work) {
  const { itemId } = await get(id);
  return transaction(async (tx) => {
    await itemModel.lockRow(itemId, tx);
    const booking = await bookingModel.findById(id, tx);
    const now = new Date();
    const lapsed = booking.status === 'PENDING' && booking.holdExpiresAt && booking.holdExpiresAt <= now;
    return bookingModel.update(id, work({ ...booking, status: lapsed ? 'EXPIRED' : booking.status }, now), tx);
  });
}

export const changeStatus = (id, to, adminId) =>
  changeLocked(id, (booking, now) => {
    if (!TRANSITIONS[booking.status]?.includes(to)) {
      throw unprocessable('INVALID_TRANSITION', `A booking that is ${booking.status} cannot become ${to}.`, { from: booking.status, to });
    }
    return {
      status: to,
      statusChangedByAdminId: adminId,
      holdExpiresAt: null,
      ...(to === 'CONFIRMED' && { confirmedAt: now }),
      ...(to === 'CANCELLED' && { cancelledAt: now }),
    };
  });

export const extendHold = (id, hours) =>
  changeLocked(id, (booking, now) => {
    if (booking.status !== 'PENDING') {
      throw unprocessable('INVALID_TRANSITION', `Only a pending booking has a hold to extend; this one is ${booking.status}.`, { from: booking.status });
    }
    // The status is written too: the expiry job may have changed it a moment ago.
    return { status: 'PENDING', holdExpiresAt: new Date((booking.holdExpiresAt ?? now).getTime() + hours * HOUR_MS) };
  });

export async function update(id, changes) {
  await get(id);
  return bookingModel.update(id, changes);
}

export async function getCalendar({ from, to, categoryId }) {
  return availability.getAdminCalendar(await itemModel.listNightly(categoryId, parseDateOnly(from), parseDateOnly(to)), { from, to });
}
