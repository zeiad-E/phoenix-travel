import { lowestPrice } from '../utils/catalog.js';
import { localize, localizeList } from '../utils/localized.js';
import { priceOut } from './common.view.js';
import { itemCardView } from './item.view.js';
import { adminMediaView, orderedMedia, publicMediaView } from './media.view.js';

// A hotel in the public list.
export const hotelCardView = (hotel, lang) => ({
  slug: hotel.slug,
  name: localize(hotel.name, lang),
  address: localize(hotel.address, lang),
  stars: hotel.stars,
  cover: publicMediaView(orderedMedia(hotel.media)[0], lang),
  fromPrice: priceOut(lowestPrice(hotel.items)),
});

// GET /hotels/:slug: the hotel and its room types.
export const hotelPageView = (hotel, lang) => ({
  hotel: {
    ...hotelCardView(hotel, lang),
    description: localize(hotel.description, lang),
    facilities: localizeList(hotel.facilities, lang),
    lat: hotel.lat,
    lng: hotel.lng,
    media: orderedMedia(hotel.media).map((media) => publicMediaView(media, lang)),
  },
  rooms: hotel.items.map((item) => itemCardView(item, lang)),
});

export const adminHotelView = (hotel) => ({
  id: hotel.id,
  slug: hotel.slug,
  name: hotel.name,
  description: hotel.description,
  address: hotel.address,
  lat: hotel.lat,
  lng: hotel.lng,
  stars: hotel.stars,
  facilities: hotel.facilities,
  active: hotel.active,
  sortOrder: hotel.sortOrder,
  media: hotel.media.map((link) => ({ ...adminMediaView(link.media), isCover: link.isCover, sortOrder: link.sortOrder })),
  roomCount: hotel._count.items,
  createdAt: hotel.createdAt,
  updatedAt: hotel.updatedAt,
});
