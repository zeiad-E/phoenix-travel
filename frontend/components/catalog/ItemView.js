import { Suspense } from 'react';
import BookingPanel from '@/components/booking/BookingPanel';
import WhatsAppPanel from '@/components/booking/WhatsAppPanel';
import JsonLd from '@/components/site/JsonLd';
import PageHead from '@/components/site/PageHead';
import Sheet from '@/components/site/Sheet';
import { FactIcon, PinIcon, TickIcon } from '@/components/site/icons';
import { localePath } from '@/i18n/config';
import { itemFacts } from '@/lib/facts';
import { fill, formatDate, formatPrice } from '@/lib/format';
import { hourOf } from '@/lib/hours';
import { absolute } from '@/lib/seo';
import Gallery from './Gallery';
import s from './ItemView.module.css';

const day = (date, lang) => formatDate(date, lang, { day: 'numeric', month: 'long' });

/** One apartment, room, trip, ticket or vehicle, with everything to know on one side and booking on the other. */
export default function ItemView({ item, categoryName, phone, lang, words }) {
  const w = words.item;
  const { category, hotel, details, deposit } = item;
  const facts = itemFacts(item, words, lang);
  const keys = details.amenities ?? details.features ?? [];
  const crumbs = [
    { name: words.nav.services, href: '/services' },
    { name: categoryName, href: `/services/${category.slug}` },
    ...(hotel ? [{ name: hotel.name, href: `/services/${category.slug}/${hotel.slug}` }] : []),
  ];

  return (
    <>
      <PageHead lang={lang} words={words} hour={hourOf(category)} title={item.name} text={item.summary} crumbs={crumbs} />
      <Sheet seed={item.slug.length} className={s.layout}>
        <div className={s.main}>
          {item.media.length > 0 && <Gallery media={item.media} words={w} name={item.name} />}

          {facts.length > 0 && (
            <ul className={s.facts} aria-label={w.facts}>
              {facts.map(([icon, text]) => <li key={text}><FactIcon name={icon} />{text}</li>)}
            </ul>
          )}
          {item.description && <Part title={w.about}><p className={s.text}>{item.description}</p></Part>}
          {keys.length > 0 && <Part title={category.bookingMode === 'STOCK' ? w.features : w.amenities}><Ticks list={keys.map((key) => w.amenity[key] ?? key.replaceAll('-', ' '))} /></Part>}
          {item.included.length > 0 && <Part title={w.included}><Ticks list={item.included} /></Part>}
          {item.excluded.length > 0 && <Part title={w.excluded}><ul className={s.plain}>{item.excluded.map((text) => <li key={text}>{text}</li>)}</ul></Part>}

          {(item.priceRules.length > 0 || item.availableFrom) && (
            <Part title={w.prices}>
              <ul className={s.plain}>
                {item.availableFrom && item.availableTo && <li>{fill(w.season, { from: day(item.availableFrom, lang), to: formatDate(item.availableTo, lang) })}</li>}
                {item.priceRules.map((rule) => (
                  <li key={rule.startDate}>
                    {fill(w.until, { from: day(rule.startDate, lang), to: day(rule.endDate, lang), price: formatPrice(rule.price, lang) })}
                  </li>
                ))}
              </ul>
            </Part>
          )}

          {(item.address || details.meetingPoint || item.lat !== null) && (
            <Part title={w.location}>
              {(details.meetingPoint || item.address) && <p>{details.meetingPoint || item.address}</p>}
              {item.lat !== null && (
                <a className={s.map} href={`https://www.google.com/maps/search/?api=1&query=${item.lat},${item.lng}`} target="_blank" rel="noreferrer"><PinIcon />{w.openMap}</a>
              )}
            </Part>
          )}

          {(item.policy || deposit.type !== 'NONE') && (
            <Part title={w.policy}>
              {item.policy && <p>{item.policy}</p>}
              {deposit.type === 'FIXED' && <p>{fill(w.depositFixed, { amount: formatPrice(deposit.value, lang) })}</p>}
              {deposit.type === 'PERCENT' && <p>{fill(w.depositPercent, { amount: `${Number(deposit.value)}%` })}</p>}
            </Part>
          )}
        </div>

        <div className={s.side}>
          {item.bookable ? (
            <Suspense>
              <BookingPanel item={item} words={words.booking} unit={words.units[item.priceUnit]} from={words.catalog.from} lang={lang} />
            </Suspense>
          ) : (
            <WhatsAppPanel item={item} words={words} phone={phone} lang={lang} />
          )}
        </div>
      </Sheet>
      <JsonLd
        data={{
          '@type': 'Product',
          name: item.name,
          description: item.description || item.summary,
          image: item.media.filter((m) => m.src && m.kind === 'IMAGE').map((m) => absolute(m.src)),
          brand: { '@type': 'Brand', name: 'Phoenix Travel' },
          ...(item.fromPrice && {
            offers: { '@type': 'Offer', price: item.fromPrice, priceCurrency: 'EGP', availability: 'https://schema.org/InStock', url: absolute(localePath(lang, `/services/${category.slug}/${item.slug}`)) },
          }),
        }}
      />
    </>
  );
}

const Part = ({ title, children }) => (
  <section className={s.part}>
    <h2>{title}</h2>
    {children}
  </section>
);

export const Ticks = ({ list }) => (
  <ul className={s.ticks}>
    {list.map((text) => <li key={text}><TickIcon />{text}</li>)}
  </ul>
);
