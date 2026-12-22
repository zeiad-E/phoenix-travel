import { money } from './money.js';

// Display rules shared by every catalog view. Pure functions over loaded rows.

// The lowest price a visitor can pay for an item: its base price, or for a vehicle (ROUTE)
// its cheapest active route. null = price on request.
export function fromPrice(item) {
  if (item.basePrice !== null && item.basePrice !== undefined) return money(item.basePrice);
  const prices = (item.routes ?? []).filter((route) => route.active !== false).map((route) => money(route.price));
  return prices.length ? prices.reduce((low, price) => (price.lt(low) ? price : low)) : null;
}

export function lowestPrice(items) {
  const prices = items.map(fromPrice).filter(Boolean);
  return prices.length ? prices.reduce((low, price) => (price.lt(low) ? price : low)) : null;
}

// Whether the item can be booked on the site. Not when its category is INQUIRY (yacht), when the
// item or its whole category is WhatsApp-only (YCH-05), or when it has no price to charge.
export function isBookable(item, category) {
  if (category.bookingMode === 'INQUIRY' || category.whatsappOnly || item.whatsappOnly) return false;
  return fromPrice(item) !== null;
}
