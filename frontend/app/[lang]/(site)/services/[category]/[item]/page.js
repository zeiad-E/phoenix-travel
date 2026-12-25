import { notFound } from 'next/navigation';
import HotelView from '@/components/catalog/HotelView';
import ItemView from '@/components/catalog/ItemView';
import { getDictionary } from '@/i18n/dictionaries';
import { apiServer } from '@/lib/api/server';
import { pageMeta } from '@/lib/seo';

/** The address holds an item, or a hotel in the category that sells rooms. */
async function load({ lang, category: slug, item: name }) {
  const page = await apiServer(`/categories/${encodeURIComponent(slug)}?pageSize=100`, { lang, required: true });
  if (!page) return null;
  const { category } = page;
  if (category.bookingMode === 'STOCK') {
    const found = await apiServer(`/hotels/${encodeURIComponent(name)}`, { lang, required: true });
    if (found) return { category, ...found };
  }
  const found = await apiServer(`/items/${encodeURIComponent(name)}`, { lang, required: true });
  return found?.item.category.slug === slug ? { category, item: found.item } : null;
}

export async function generateMetadata({ params }) {
  const { lang, category, item: name } = await params;
  const found = await load({ lang, category, item: name });
  if (!found) return {};
  const { item, hotel } = found;
  const path = `/services/${category}/${name}`;
  const image = (item ?? hotel).media.find((media) => media.kind === 'IMAGE');
  if (hotel) return pageMeta({ lang, path, title: hotel.name, description: hotel.description.slice(0, 200), image });
  return pageMeta({ lang, path, title: item.seo.title || item.name, description: item.seo.description || item.summary, image });
}

export default async function ItemPage({ params }) {
  const { lang, category, item } = await params;
  const found = await load({ lang, category, item });
  if (!found) notFound();
  const [words, settings] = await Promise.all([getDictionary(lang), apiServer('/settings/public', { lang })]);
  const shared = { lang, words, phone: settings?.contact.whatsapp };

  if (!found.hotel) return <ItemView item={found.item} categoryName={found.category.name} {...shared} />;
  const rooms = await Promise.all(found.rooms.map((room) => apiServer(`/items/${room.slug}`, { lang })));
  return <HotelView hotel={found.hotel} rooms={rooms.filter(Boolean).map((room) => room.item)} category={found.category} {...shared} />;
}
