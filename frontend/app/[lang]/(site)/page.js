import Reviews from '@/components/home/Reviews';
import Services from '@/components/home/Services';
import Stay from '@/components/home/Stay';
import Where from '@/components/home/Where';
import JsonLd from '@/components/site/JsonLd';
import Voyage from '@/components/voyage/Voyage';
import { getDictionary } from '@/i18n/dictionaries';
import { apiServer } from '@/lib/api/server';
import { whatsappLink } from '@/lib/format';
import { absolute, pageMeta } from '@/lib/seo';

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { seo } = await getDictionary(lang);
  return pageMeta({ lang, title: seo.homeTitle, description: seo.homeDescription });
}

export default async function HomePage({ params }) {
  const { lang } = await params;
  const { voyage, services, stay, where, common, home, reviews: reviewWords, seo } = await getDictionary(lang);
  const [settings, categories, apartments, featured, newest, summary] = await Promise.all([
    apiServer('/settings/public', { lang }),
    apiServer('/categories', { lang }),
    apiServer('/categories/apartments', { lang }),
    apiServer('/reviews?featured=true&pageSize=4', { lang }),
    apiServer('/reviews?pageSize=4', { lang }),
    apiServer('/reviews/summary', { lang }),
  ]);
  // the reviews chosen in the dashboard, or the latest ones until some are chosen
  const quotes = featured?.data.length > 0 ? featured.data : newest?.data ?? [];
  const phone = settings?.contact.whatsapp;
  const places = apartments?.items.data.slice(0, 3) ?? [];

  return (
    <>
      <Voyage lang={lang} words={voyage} planHref={phone && whatsappLink(phone, common.whatsappHello)} />
      {categories?.data.length > 0 && <Services lang={lang} words={services} categories={categories.data} />}
      {places.length > 0 && <Stay lang={lang} words={stay} apartments={places} />}
      <Where words={where} />
      {quotes.length > 0 && <Reviews lang={lang} title={home.reviewsTitle} all={home.reviewsAll} words={reviewWords} reviews={quotes} />}
      {settings && (
        <JsonLd
          data={{
            '@type': 'TravelAgency',
            name: 'Phoenix Travel',
            alternateName: 'فونكس ترافل',
            description: seo.homeDescription,
            url: absolute('/'),
            logo: absolute('/brand/phoenix-180.png'),
            image: absolute('/voyage/og.jpg'),
            telephone: settings.contact.phone,
            email: settings.contact.email,
            address: { '@type': 'PostalAddress', streetAddress: settings.contact.address, addressLocality: 'Marsa Matrouh', addressCountry: 'EG' },
            ...(settings.contact.map && { geo: { '@type': 'GeoCoordinates', latitude: settings.contact.map.lat, longitude: settings.contact.map.lng } }),
            sameAs: Object.values(settings.social),
            ...(summary?.count > 0 && { aggregateRating: { '@type': 'AggregateRating', ratingValue: summary.average, reviewCount: summary.count } }),
          }}
        />
      )}
    </>
  );
}
