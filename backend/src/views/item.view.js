import { fromPrice, isBookable } from '../utils/catalog.js';
import { localize, localizeList } from '../utils/localized.js';
import { TEXT_DETAILS } from '../validators/itemDetails.validators.js';
import { dateOut, priceOut } from './common.view.js';
import { adminMediaView, orderedMedia, publicMediaView } from './media.view.js';

// An item as a card in a list (category page, hotel page). `item` is loaded with ITEM_CARD_INCLUDE.
export function itemCardView(item, lang) {
  return {
    id: item.id,
    slug: item.slug,
    name: localize(item.name, lang),
    summary: localize(item.summary, lang),
    cover: publicMediaView(orderedMedia(item.media)[0], lang),
    category: { slug: item.category.slug, bookingMode: item.category.bookingMode },
    hotel: item.hotel ? { slug: item.hotel.slug, name: localize(item.hotel.name, lang) } : null,
    priceUnit: item.priceUnit,
    basePrice: priceOut(item.basePrice),
    fromPrice: priceOut(fromPrice(item)),
    featured: item.featured,
    whatsappOnly: item.whatsappOnly || item.category.whatsappOnly,
    bookable: isBookable(item, item.category),
  };
}

// The WhatsApp text a visitor sends for an item booked by message (INQUIRY or WhatsApp-only).
const WHATSAPP_GREETING = { en: "Hello, I'd like to book: ", ar: 'مرحبًا، أود حجز: ' };
const whatsappMessage = (name, lang) => `${WHATSAPP_GREETING[lang] ?? WHATSAPP_GREETING.en}${name}`;

// Text inside details (building, meeting point, ...) in the visitor's language.
function localizedDetails(details, mode, lang) {
  const out = { ...details };
  for (const key of TEXT_DETAILS[mode] ?? []) if (out[key] !== undefined) out[key] = localize(out[key], lang);
  return out;
}

// GET /items/:slug: the item's page. Deposit and policy are the item's own, else its category's.
export function itemPageView(item, lang) {
  const { category } = item;
  const ownDeposit = item.depositType !== null;
  const card = itemCardView(item, lang);
  return {
    ...card,
    description: localize(item.description, lang),
    included: localizeList(item.included, lang),
    excluded: localizeList(item.excluded, lang),
    address: localize(item.address, lang),
    lat: item.lat,
    lng: item.lng,
    childPrice: priceOut(item.childPrice),
    availableFrom: dateOut(item.availableFrom),
    availableTo: dateOut(item.availableTo),
    minNights: item.minNights,
    checkInTime: item.checkInTime,
    checkOutTime: item.checkOutTime,
    details: localizedDetails(item.details, category.bookingMode, lang),
    deposit: ownDeposit
      ? { type: item.depositType, value: priceOut(item.depositValue) }
      : { type: category.depositType, value: priceOut(category.depositValue) },
    policy: localize(item.policy, lang) || localize(category.policy, lang),
    media: orderedMedia(item.media).map((media) => publicMediaView(media, lang)),
    hotel: item.hotel ? { slug: item.hotel.slug, name: localize(item.hotel.name, lang), stars: item.hotel.stars } : null,
    routes: item.routes.map((route) => ({
      id: route.id,
      from: localize(route.from, lang),
      to: localize(route.to, lang),
      price: priceOut(route.price),
      roundTripPrice: priceOut(route.roundTripPrice),
    })),
    timeSlots: item.timeSlots.map((slot) => ({ id: slot.id, startTime: slot.startTime, label: localize(slot.label, lang) })),
    priceRules: item.priceRules.map((rule) => ({
      startDate: dateOut(rule.startDate),
      endDate: dateOut(rule.endDate),
      price: priceOut(rule.price),
      label: rule.label,
    })),
    whatsappMessage: whatsappMessage(card.name, lang),
    seo: { title: localize(item.seo?.title, lang), description: localize(item.seo?.description, lang) },
  };
}

// ── Dashboard views ──────────────────────────────────────────────────────────────────────

export const adminRouteView = (route) => ({
  id: route.id,
  itemId: route.itemId,
  from: route.from,
  to: route.to,
  price: priceOut(route.price),
  roundTripPrice: priceOut(route.roundTripPrice),
  active: route.active,
  sortOrder: route.sortOrder,
});

export const adminSlotView = (slot) => ({
  id: slot.id,
  itemId: slot.itemId,
  startTime: slot.startTime,
  label: slot.label,
  active: slot.active,
  sortOrder: slot.sortOrder,
});

export const adminPriceRuleView = (rule) => ({
  id: rule.id,
  itemId: rule.itemId,
  startDate: dateOut(rule.startDate),
  endDate: dateOut(rule.endDate),
  price: priceOut(rule.price),
  label: rule.label,
});

export const adminBlockView = (block) => ({
  id: block.id,
  itemId: block.itemId,
  startDate: dateOut(block.startDate),
  endDate: dateOut(block.endDate),
  quantity: block.quantity,
  note: block.note,
});

const adminCategoryRef = (category) => ({ id: category.id, slug: category.slug, name: category.name, bookingMode: category.bookingMode });
const adminHotelRef = (hotel) => (hotel ? { id: hotel.id, slug: hotel.slug, name: hotel.name } : null);

// A row in the dashboard's item list.
export const adminItemRowView = (item) => ({
  id: item.id,
  slug: item.slug,
  name: item.name,
  category: adminCategoryRef(item.category),
  hotel: adminHotelRef(item.hotel),
  cover: adminMediaView(orderedMedia(item.media)[0]),
  priceUnit: item.priceUnit,
  basePrice: priceOut(item.basePrice),
  active: item.active,
  featured: item.featured,
  whatsappOnly: item.whatsappOnly,
  sortOrder: item.sortOrder,
  archivedAt: item.archivedAt,
  updatedAt: item.updatedAt,
});

// The item editor: every field, raw, with its parts.
export const adminItemView = (item) => ({
  id: item.id,
  slug: item.slug,
  categoryId: item.categoryId,
  category: adminCategoryRef(item.category),
  hotelId: item.hotelId,
  hotel: adminHotelRef(item.hotel),
  name: item.name,
  summary: item.summary,
  description: item.description,
  included: item.included,
  excluded: item.excluded,
  address: item.address,
  lat: item.lat,
  lng: item.lng,
  basePrice: priceOut(item.basePrice),
  childPrice: priceOut(item.childPrice),
  priceUnit: item.priceUnit,
  availableFrom: dateOut(item.availableFrom),
  availableTo: dateOut(item.availableTo),
  stockQuantity: item.stockQuantity,
  capacity: item.capacity,
  minNights: item.minNights,
  checkInTime: item.checkInTime,
  checkOutTime: item.checkOutTime,
  whatsappOnly: item.whatsappOnly,
  details: item.details,
  policy: item.policy,
  depositType: item.depositType,
  depositValue: priceOut(item.depositValue),
  active: item.active,
  featured: item.featured,
  archivedAt: item.archivedAt,
  sortOrder: item.sortOrder,
  seo: item.seo,
  media: item.media.map((link) => ({ ...adminMediaView(link.media), isCover: link.isCover, sortOrder: link.sortOrder })),
  routes: item.routes.map(adminRouteView),
  timeSlots: item.timeSlots.map(adminSlotView),
  priceRules: item.priceRules.map(adminPriceRuleView),
  blocks: item.blocks.map(adminBlockView),
  bookingCount: item._count.bookings,
  createdAt: item.createdAt,
  updatedAt: item.updatedAt,
});
