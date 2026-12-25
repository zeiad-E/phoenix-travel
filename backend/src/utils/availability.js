import { addDays, eachNight, toDateOnly } from './dates.js';

// Availability maths. Pure functions over loaded rows; services/availability.service.js loads them.

// Is the date inside the item's season, [availableFrom, availableTo)? No dates = all year.
export const inSeason = (item, date) =>
  (!item.availableFrom || date >= toDateOnly(item.availableFrom)) && (!item.availableTo || date < toDateOnly(item.availableTo));

// Does a booking or block cover this date? A row without an end date lasts one day.
const covers = (row, date) => {
  const start = toDateOnly(row.startDate);
  return start <= date && date < (row.endDate ? toDateOnly(row.endDate) : addDays(start, 1));
};

export const unitsTaken = (rows, date) => rows.filter((row) => covers(row, date)).reduce((sum, row) => sum + row.quantity, 0);

// Rooms or apartments: how many units are free on each night of [from, to).
export function nightlyAvailability(item, { from, to }, { bookings, blocks }) {
  return eachNight(from, to).map((date) => ({
    date,
    available: inSeason(item, date) ? Math.max(0, item.stockQuantity - unitsTaken(bookings, date) - unitsTaken(blocks, date)) : 0,
  }));
}

// Activities: places left on a date and time slot. Rides are counted per ride, everything else
// per person. A booking made before the activity had time slots counts in every slot, since
// nobody knows which one it joins. null = unlimited.
export function remainingPlaces(item, { date, timeSlotId }, bookings) {
  if (!inSeason(item, date)) return 0;
  if (item.capacity === null) return null;
  const taken = bookings
    .filter((booking) => covers(booking, date) && (!booking.timeSlotId || booking.timeSlotId === timeSlotId))
    .reduce((sum, booking) => sum + (item.priceUnit === 'PER_RIDE' ? booking.quantity : booking.adults + booking.children), 0);
  return Math.max(0, item.capacity - taken);
}
