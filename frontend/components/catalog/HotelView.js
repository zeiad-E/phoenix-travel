import JsonLd from '@/components/site/JsonLd';
import PageHead from '@/components/site/PageHead';
import Sheet from '@/components/site/Sheet';
import { PinIcon } from '@/components/site/icons';
import Stars from '@/components/ui/Stars';
import { fill } from '@/lib/format';
import { itemRow } from '@/lib/rows';
import { absolute } from '@/lib/seo';
import Gallery from './Gallery';
import { Ticks } from './ItemView';
import StayList from './StayList';
import s from './ItemView.module.css';

/** A partner hotel: what it is like, then its rooms with the search for free nights. */
export default function HotelView({ hotel, rooms, category, phone, lang, words }) {
  const w = words.catalog.hotel;
  return (
    <>
      <PageHead
        lang={lang}
        words={words}
        hour="afternoon"
        title={hotel.name}
        text={hotel.address}
        crumbs={[{ name: words.nav.services, href: '/services' }, { name: category.name, href: `/services/${category.slug}` }]}
      >
        {hotel.stars && <Stars value={hotel.stars} label={fill(w.stars, { n: hotel.stars })} />}
      </PageHead>
      <Sheet seed={hotel.slug.length}>
        <div className={s.main}>
          {hotel.media.length > 0 && <div className={s.wideGallery}><Gallery media={hotel.media} words={words.item} name={hotel.name} /></div>}
          {hotel.description && <p className={`${s.part} ${s.text}`}>{hotel.description}</p>}
          {hotel.facilities.length > 0 && (
            <section className={s.part}>
              <h2>{w.facilities}</h2>
              <Ticks list={hotel.facilities} />
            </section>
          )}
          {hotel.lat !== null && (
            <a className={s.map} href={`https://www.google.com/maps/search/?api=1&query=${hotel.lat},${hotel.lng}`} target="_blank" rel="noreferrer"><PinIcon />{words.item.openMap}</a>
          )}
          <section>
            <h2 className={s.rooms}>{w.rooms}</h2>
            {rooms.length > 0 ? (
              <StayList rows={rooms.map((room) => itemRow(room, words, lang))} category={category.slug} lang={lang} words={words.catalog.filter} see={words.catalog.see} phone={phone} />
            ) : (
              <p>{w.noRooms}</p>
            )}
          </section>
        </div>
      </Sheet>
      <JsonLd
        data={{
          '@type': 'Hotel',
          name: hotel.name,
          description: hotel.description,
          address: hotel.address,
          image: hotel.media.filter((m) => m.kind === 'IMAGE').map((m) => absolute(m.src)),
          ...(hotel.stars && { starRating: { '@type': 'Rating', ratingValue: hotel.stars } }),
          ...(hotel.lat !== null && { geo: { '@type': 'GeoCoordinates', latitude: hotel.lat, longitude: hotel.lng } }),
        }}
      />
    </>
  );
}
