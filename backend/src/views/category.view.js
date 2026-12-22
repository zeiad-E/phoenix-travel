import { lowestPrice } from '../utils/catalog.js';
import { localize } from '../utils/localized.js';
import { priceOut } from './common.view.js';
import { itemCardView } from './item.view.js';
import { adminMediaView, publicMediaView } from './media.view.js';

const seoView = (seo, lang) => ({ title: localize(seo?.title, lang), description: localize(seo?.description, lang) });

// A category in the public menu / home page.
export const categoryCardView = (category, lang) => ({
  slug: category.slug,
  bookingMode: category.bookingMode,
  name: localize(category.name, lang),
  summary: localize(category.summary, lang),
  icon: category.icon,
  cover: publicMediaView(category.coverMedia, lang),
  fromPrice: priceOut(lowestPrice(category.items)),
  whatsappOnly: category.whatsappOnly,
});

// GET /categories/:slug
export const categoryPageView = ({ category, items }, lang) => ({
  category: {
    ...categoryCardView(category, lang),
    description: localize(category.description, lang),
    policy: localize(category.policy, lang),
    deposit: { type: category.depositType, value: priceOut(category.depositValue) },
    seo: seoView(category.seo, lang),
  },
  items: { data: items.data.map((item) => itemCardView(item, lang)), meta: items.meta },
});

// The dashboard's view: raw text in every language and every field.
export const adminCategoryView = (category) => ({
  id: category.id,
  slug: category.slug,
  bookingMode: category.bookingMode,
  name: category.name,
  summary: category.summary,
  description: category.description,
  coverMediaId: category.coverMediaId,
  cover: adminMediaView(category.coverMedia),
  icon: category.icon,
  active: category.active,
  whatsappOnly: category.whatsappOnly,
  sortOrder: category.sortOrder,
  policy: category.policy,
  depositType: category.depositType,
  depositValue: priceOut(category.depositValue),
  seo: category.seo,
  itemCount: category._count.items,
  createdAt: category.createdAt,
  updatedAt: category.updatedAt,
});
