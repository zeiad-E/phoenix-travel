import { addDays, eachNight, nightsBetween, toDateOnly } from '../utils/dates.js';
import { unprocessable } from '../utils/httpError.js';
import { money, sumMoney } from '../utils/money.js';

// Prices a booking. Pure: `item` comes loaded with its category, price rules, routes and slots.
// All maths is in Decimal; amounts leave as strings with 2 decimals.

const out = (value) => money(value).toFixed(2);

// The price of one night: the period price covering it, else the base price.
export function nightlyPrice(item, date) {
  const rule = item.priceRules.find((row) => toDateOnly(row.startDate) <= date && date < toDateOnly(row.endDate));
  return money(rule ? rule.price : item.basePrice);
}

function checkGuests(guests, most) {
  if (most !== undefined && guests > most) {
    throw unprocessable('TOO_MANY_GUESTS', `This booking has room for ${most} people.`, { maxGuests: most });
  }
}

// One line per run of nights at the same price.
function nightLines(item, { startDate, endDate, quantity, adults, children }) {
  const nights = nightsBetween(startDate, endDate);
  if (nights < item.minNights) {
    throw unprocessable('MIN_NIGHTS', `The shortest stay is ${item.minNights} nights.`, { minNights: item.minNights });
  }
  const { maxGuests } = item.details ?? {};
  checkGuests(adults + children, maxGuests && maxGuests * quantity);

  const lines = [];
  for (const date of eachNight(startDate, endDate)) {
    const price = nightlyPrice(item, date);
    const last = lines.at(-1);
    if (last?.price.eq(price)) last.nights += 1;
    else lines.push({ price, startDate: date, nights: 1 });
  }
  return lines.map(({ price, startDate: start, nights: count }) => ({
    labelKey: 'nights',
    startDate: start,
    endDate: addDays(start, count),
    nights: count,
    quantity,
    unitPrice: out(price),
    amount: out(price.times(count).times(quantity)),
  }));
}

const line = (labelKey, unitPrice, quantity) => ({ labelKey, quantity, unitPrice: out(unitPrice), amount: out(money(unitPrice).times(quantity)) });

function activityLines(item, { quantity, adults, children }) {
  if (item.priceUnit === 'PER_RIDE') return [line('rides', item.basePrice, quantity)];
  const tickets = item.priceUnit === 'PER_TICKET';
  const lines = [line(tickets ? 'adultTickets' : 'adults', item.basePrice, adults)];
  if (children > 0) lines.push(line(tickets ? 'childTickets' : 'children', item.childPrice ?? item.basePrice, children));
  return lines;
}

function routeLines(item, { routeId, roundTrip, quantity, adults, children }) {
  const { seats } = item.details ?? {};
  checkGuests(adults + children, seats && seats * quantity);
  const route = item.routes.find((row) => row.id === routeId);
  if (roundTrip && route.roundTripPrice === null) throw unprocessable('NO_ROUND_TRIP', 'This route has no round-trip price.');
  return [line(roundTrip ? 'roundTrip' : 'oneWay', roundTrip ? route.roundTripPrice : route.price, quantity)];
}

const LINES = { STOCK: nightLines, UNIT: nightLines, ACTIVITY: activityLines, ROUTE: routeLines };

// The item's own deposit rule, else its category's.
function depositFor(item, total) {
  const { depositType, depositValue } = item.depositType ? item : item.category;
  if (depositType === 'FIXED') return money(depositValue).gt(total) ? total : money(depositValue);
  if (depositType === 'PERCENT') return total.times(depositValue).div(100).toDecimalPlaces(2);
  return money(0);
}

export function quote(item, selection) {
  const lines = LINES[item.category.bookingMode](item, selection);
  const total = sumMoney(lines.map((row) => row.amount));
  return { lines, total: out(total), deposit: out(depositFor(item, total)), currency: 'EGP' };
}
