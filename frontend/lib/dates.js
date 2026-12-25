/** Days are 'YYYY-MM-DD' strings everywhere, so they compare with < and never shift with a time zone. */
const text = (date) => date.toISOString().slice(0, 10);

/** Today in Egypt, which is the day the bookings go by. */
export const cairoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());

export const addDays = (day, n) => text(new Date(Date.parse(day) + n * 86400000));
export const nightsBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);

export const monthOf = (day) => day.slice(0, 7);
export function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number);
  return text(new Date(Date.UTC(y, m - 1 + n, 1))).slice(0, 7);
}

/** The days of a month, with the empty places before the 1st. The week starts on Saturday in Arabic, on Monday in English. */
export function monthGrid(month, lang) {
  const first = `${month}-01`;
  const weekday = new Date(first).getUTCDay();
  const start = weekStart(lang);
  const days = Array.from({ length: nightsBetween(first, `${addMonths(month, 1)}-01`) }, (_, i) => addDays(first, i));
  return [...Array((weekday - start + 7) % 7).fill(null), ...days];
}
export const weekStart = (lang) => (lang === 'ar' ? 6 : 1);
