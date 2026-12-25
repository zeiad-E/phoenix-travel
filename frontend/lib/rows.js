import { localePath } from '@/i18n/config';
import { itemFacts } from './facts';
import { formatPrice } from './format';

const priceOf = (amount, words, lang) => (amount ? { from: words.catalog.from, price: formatPrice(amount, lang) } : { price: words.catalog.onRequest });

/** An item of the API → what ItemRow shows. */
export const itemRow = (item, words, lang) => ({
  slug: item.slug,
  href: localePath(lang, `/services/${item.category.slug}/${item.slug}`),
  name: item.name,
  summary: item.summary,
  cover: item.cover,
  facts: itemFacts(item, words, lang).slice(0, 4),
  ...priceOf(item.fromPrice, words, lang),
  unit: item.fromPrice && words.units[item.priceUnit],
});

export const hotelRow = (hotel, category, words, lang) => ({
  slug: hotel.slug,
  href: localePath(lang, `/services/${category}/${hotel.slug}`),
  name: hotel.name,
  summary: hotel.address,
  cover: hotel.cover,
  ...priceOf(hotel.fromPrice, words, lang),
  unit: hotel.fromPrice && words.units.PER_NIGHT,
});
