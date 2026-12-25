import { notFound } from 'next/navigation';
import ItemRow from '@/components/catalog/ItemRow';
import list from '@/components/catalog/ItemRow.module.css';
import RouteFinder from '@/components/catalog/RouteFinder';
import StayList from '@/components/catalog/StayList';
import PageHead from '@/components/site/PageHead';
import Sheet from '@/components/site/Sheet';
import { WhatsAppIcon } from '@/components/site/icons';
import { getDictionary } from '@/i18n/dictionaries';
import { apiServer } from '@/lib/api/server';
import { fill, whatsappLink } from '@/lib/format';
import { hourOf } from '@/lib/hours';
import { hotelRow, itemRow } from '@/lib/rows';
import { pageMeta } from '@/lib/seo';

const load = (category, lang) => apiServer(`/categories/${encodeURIComponent(category)}?pageSize=100`, { lang, required: true });

export async function generateMetadata({ params }) {
  const { lang, category: slug } = await params;
  const page = await load(slug, lang);
  if (!page) return {};
  const { seo, name, summary, cover } = page.category;
  return pageMeta({ lang, path: `/services/${slug}`, title: seo.title || name, description: seo.description || summary, image: cover });
}

/** One service: its items, shown the way that kind of thing is chosen. */
export default async function CategoryPage({ params }) {
  const { lang, category: slug } = await params;
  const page = await load(slug, lang);
  if (!page) notFound();
  const { category, items } = page;
  const [words, settings] = await Promise.all([getDictionary(lang), apiServer('/settings/public', { lang })]);
  const phone = settings?.contact.whatsapp;

  return (
    <>
      <PageHead
        lang={lang}
        words={words}
        hour={hourOf(category)}
        title={category.name}
        text={category.description || category.summary}
        crumbs={[{ name: words.nav.services, href: '/services' }]}
        media={category.cover}
      />
      <Sheet seed={slug.length}>
        <Items lang={lang} words={words} phone={phone} category={category} items={items.data} />
      </Sheet>
    </>
  );
}

async function Items({ lang, words, phone, category, items }) {
  const { catalog } = words;

  if (category.bookingMode === 'STOCK') {
    const hotels = (await apiServer('/hotels', { lang, required: true })).data;
    if (hotels.length > 0) {
      return <StayList hotels rows={hotels.map((hotel) => hotelRow(hotel, category.slug, words, lang))} category={category.slug} lang={lang} words={catalog.filter} see={catalog.see} phone={phone} />;
    }
  }
  if (items.length === 0) {
    return (
      <div className={list.empty}>
        <p>{catalog.empty}</p>
        {phone && (
          <a className="button" data-kind="whatsapp" href={whatsappLink(phone, fill(words.common.whatsappAbout, { name: category.name }))} target="_blank" rel="noreferrer">
            <WhatsAppIcon />
            {words.common.whatsapp}
          </a>
        )}
      </div>
    );
  }

  // The list has no details (guests, routes…); each item's own answer has, and its page needs it next.
  const full = (await Promise.all(items.map((item) => apiServer(`/items/${item.slug}`, { lang })))).filter(Boolean).map(({ item }) => item);

  if (category.bookingMode === 'ROUTE') {
    const vehicles = full.map((item) => ({ slug: item.slug, name: item.name, href: itemRow(item, words, lang).href, seats: item.details.seats, luggage: item.details.luggage, routes: item.routes }));
    return <RouteFinder vehicles={vehicles} lang={lang} words={catalog.transport} phone={phone} />;
  }

  const rows = full.map((item) => itemRow(item, words, lang));
  if (category.bookingMode === 'UNIT') return <StayList rows={rows} category={category.slug} lang={lang} words={catalog.filter} see={catalog.see} phone={phone} />;
  return <div className={list.list}>{rows.map((row) => <ItemRow key={row.slug} row={row} see={catalog.see} />)}</div>;
}
