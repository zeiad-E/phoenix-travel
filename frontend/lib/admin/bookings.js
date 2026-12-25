import { fill, formatDate, formatTime, plural } from '@/lib/format';
import { nightsBetween } from '@/lib/dates';

export const STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW', 'EXPIRED'];
/** Where a booking may go from here; the API has the same rule. */
export const NEXT_STATUSES = { PENDING: ['CONFIRMED', 'CANCELLED'], CONFIRMED: ['COMPLETED', 'NO_SHOW', 'CANCELLED'] };

/** A hold that ran out counts as ended at once; the API writes it down a few minutes later. */
export const statusOf = (booking) => (booking.status === 'PENDING' && booking.holdExpiresAt && new Date(booking.holdExpiresAt) <= new Date() ? 'EXPIRED' : booking.status);

export const shortDate = (day, lang) => formatDate(day, lang, { day: 'numeric', month: 'short', year: 'numeric' });

/** '29 Jul 2027 to 3 Aug 2027', or the day of a trip with its time. */
export function whenOf({ startDate, endDate, snapshot, pickupTime }, w, lang) {
  if (endDate) return fill(w.bookings.stay, { from: shortDate(startDate, lang), to: shortDate(endDate, lang) });
  const time = snapshot?.timeSlot?.startTime ?? pickupTime;
  return [shortDate(startDate, lang), time && formatTime(time, lang)].filter(Boolean).join(lang === 'ar' ? '، ' : ', ');
}

export const nightsText = ({ startDate, endDate }, w, lang) => endDate && plural(w.bookings.nights, nightsBetween(startDate, endDate), lang);

export const peopleText = ({ adults, children }, w, lang) =>
  [plural(w.bookings.adults, adults, lang), children > 0 && plural(w.bookings.children, children, lang)].filter(Boolean).join(lang === 'ar' ? ' و' : ', ');
