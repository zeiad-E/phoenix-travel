import { fill, plural } from './format';

export const isNightly = (item) => ['UNIT', 'STOCK'].includes(item.category.bookingMode);
export const isRoute = (item) => item.category.bookingMode === 'ROUTE';

/** Which numbers the customer chooses. The rest follows from them. */
export function countersOf(item) {
  const mode = item.category.bookingMode;
  if (mode === 'UNIT') return ['guests'];
  if (mode === 'STOCK') return ['roomsCount', 'guests'];
  if (mode === 'ROUTE') return ['passengers'];
  if (item.priceUnit === 'PER_RIDE') return ['rides'];
  return item.childPrice ? ['adults', 'children'] : ['adults'];
}

/**
 * A choice lives in the address (?start=…&end=…&adults=2), so it survives the way from a list to the
 * item to the booking form, the back button, and a link sent to a friend.
 */
export function selectionFrom(params, item) {
  const day = (key) => (/^20\d\d-\d\d-\d\d$/.test(params.get(key) ?? '') ? params.get(key) : null);
  const number = (key, min) => Math.min(500, Math.max(min, Math.trunc(Number(params.get(key))) || min));
  const known = (list, id) => list.find((entry) => entry.id === id)?.id ?? null;
  const start = day('start');
  const end = day('end');
  return {
    startDate: start,
    endDate: isNightly(item) && start && end > start ? end : null,
    quantity: Math.min(100, number('qty', 1)),
    adults: number('adults', 1),
    children: number('children', 0),
    // one start time is not a choice
    timeSlotId: item.timeSlots.length === 1 ? item.timeSlots[0].id : known(item.timeSlots, params.get('slot')),
    routeId: known(item.routes, params.get('route')) ?? item.routes[0]?.id ?? null,
    roundTrip: params.get('round') === '1',
  };
}

export function toQuery(choice) {
  const { startDate, endDate, quantity, adults, children, timeSlotId, routeId, roundTrip } = choice;
  const entries = { start: startDate, end: endDate, qty: quantity > 1 && quantity, adults: adults > 1 && adults, children: children > 0 && children, slot: timeSlotId, route: routeId, round: roundTrip && 1 };
  return new URLSearchParams(Object.entries(entries).filter(([, value]) => value));
}

/** The choice as the API wants it, or null while something is still missing. */
export function toBody(item, choice) {
  if (!choice.startDate) return null;
  if (isNightly(item) && !choice.endDate) return null;
  if (item.timeSlots.length > 0 && !choice.timeSlotId) return null;
  if (isRoute(item) && !choice.routeId) return null;
  const quantity = isRoute(item) ? Math.ceil(choice.adults / item.details.seats) : choice.quantity;
  const roundTrip = choice.roundTrip && Boolean(item.routes.find((route) => route.id === choice.routeId)?.roundTripPrice);
  return { ...choice, itemId: item.id, quantity, roundTrip };
}

/** A problem from the API in the visitor's words. */
export function errorText(error, words) {
  const text = words.errors[error.code] ?? words.errors.OTHER;
  const details = Array.isArray(error.details) ? {} : error.details;
  return fill(text, details ?? {});
}

/** '3 nights × EGP 600' */
export function lineText(line, words, lang, price) {
  const { labelKey, quantity, nights } = line;
  const text = plural(words.lines[labelKey], nights ?? quantity, lang, { price });
  return nights && quantity > 1 ? fill(words.lines.nightsRooms, { nights: text, n: quantity }) : text;
}
