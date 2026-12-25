// Booking dates are calendar dates ('YYYY-MM-DD') in the Africa/Cairo day, stored in
// @db.Date columns, which Prisma reads and writes as a Date at UTC midnight.
// Every range is half-open, [start, end): the check-out date is not a booked night.
// All maths is done in UTC on whole days, so daylight-saving changes cannot shift a date.

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const cairoFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// Today's date in Marsa Matrouh. Never use the server's or the database's own "today".
export const cairoToday = (now = new Date()) => cairoFormatter.format(now);

const cairoClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

// The time in Marsa Matrouh, 'HH:MM'.
export const cairoTime = (now = new Date()) => cairoClock.format(now);

// True for a real calendar date written as YYYY-MM-DD (rejects 2027-02-30).
export function isDateOnly(value) {
  if (typeof value !== 'string' || !DATE_ONLY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// 'YYYY-MM-DD' → Date at UTC midnight (what a @db.Date column holds).
export function parseDateOnly(value) {
  if (!isDateOnly(value)) throw new RangeError(`Not a date (YYYY-MM-DD): ${value}`);
  return new Date(`${value}T00:00:00Z`);
}

// A Date from a @db.Date column, or a 'YYYY-MM-DD' string → 'YYYY-MM-DD'.
export const toDateOnly = (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : parseDateOnly(value).toISOString().slice(0, 10));

export const addDays = (date, days) => toDateOnly(new Date(parseDateOnly(toDateOnly(date)).getTime() + days * DAY_MS));

export const nightsBetween = (start, end) =>
  Math.max(0, Math.round((parseDateOnly(toDateOnly(end)) - parseDateOnly(toDateOnly(start))) / DAY_MS));

// Every booked night of [start, end): eachNight('2027-08-08', '2027-08-10') → ['2027-08-08', '2027-08-09'].
export function eachNight(start, end) {
  const first = toDateOnly(start);
  return Array.from({ length: nightsBetween(first, end) }, (_, i) => addDays(first, i));
}

// Do [aStart, aEnd) and [bStart, bEnd) share at least one night? Back-to-back stays do not.
export function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  const [as, ae, bs, be] = [aStart, aEnd, bStart, bEnd].map(toDateOnly);
  return as < be && bs < ae; // YYYY-MM-DD strings compare in date order
}
