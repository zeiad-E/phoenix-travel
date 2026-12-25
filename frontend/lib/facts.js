import { formatTime, plural, fill } from './format';

/** What to know about an item at a glance, as [icon, sentence]. The most telling facts come first, and cards show those. */
export function itemFacts(item, words, lang) {
  const { details: d, category, timeSlots } = item;
  const w = words.item;
  const count = (key, n) => plural(w[key], n, lang);
  const facts = [
    d.maxGuests && ['guests', count('guests', d.maxGuests)],
    d.rooms > 0 && ['rooms', count('rooms', d.rooms)],
    d.beds && ['beds', count('beds', d.beds)],
    d.bedType && ['beds', d.bedType],
    d.bathrooms > 0 && ['baths', count('baths', d.bathrooms)],
    d.view && w.view[d.view] && ['view', w.view[d.view]],
    d.beachDistanceM !== undefined && ['view', fill(w.beach, { n: d.beachDistanceM })],
    d.floor !== undefined && ['floor', d.floor === 0 ? w.ground : fill(w.floor, { n: d.floor })],
    d.durationMinutes && ['clock', d.durationMinutes % 60 ? count('minutes', d.durationMinutes) : count('hours', d.durationMinutes / 60)],
    timeSlots?.length > 0 && ['clock', fill(w.starts, { time: timeSlots.map((slot) => formatTime(slot.startTime, lang)).join(lang === 'ar' ? '، ' : ', ') })],
    d.minAge > 0 && ['age', fill(w.minAge, { n: d.minAge })],
    d.transportIncluded !== undefined && ['ride', d.transportIncluded ? w.transportYes : w.transportNo],
    d.seats && ['guests', fill(w.seats, { n: d.seats })],
    d.luggage > 0 && ['luggage', fill(w.luggage, { n: d.luggage })],
    d.schedule && ['clock', d.schedule],
    ['UNIT', 'STOCK'].includes(category.bookingMode) && item.minNights > 1 && ['nights', count('minNights', item.minNights)],
    item.checkInTime && item.checkOutTime && ['key', fill(w.checkIn, { time: formatTime(item.checkInTime, lang), time2: formatTime(item.checkOutTime, lang) })],
  ];
  return facts.filter(Boolean);
}
