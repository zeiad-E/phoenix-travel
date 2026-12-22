import { fromPrice, isBookable } from '../utils/catalog.js';
import { localize } from '../utils/localized.js';
import { priceOut } from './common.view.js';
import { orderedMedia, publicMediaView } from './media.view.js';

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
