import Link from 'next/link';
import Photo from '@/components/site/Photo';
import Reveal from '@/components/site/Reveal';
import TornEdge from '@/components/site/TornEdge';
import { localePath } from '@/i18n/config';
import { formatPrice } from '@/lib/format';
import s from './Stay.module.css';

export default function Stay({ lang, words, apartments }) {
  return (
    <Reveal id="stay" className={s.stay}>
      <TornEdge seed={11} />
      <div className="wrap">
        <div className={s.head}>
          <h2 data-reveal>{words.title}</h2>
          <p data-reveal style={{ '--i': 1 }}>{words.intro}</p>
        </div>
        <ul className={s.places}>
          {apartments.map((place, i) => (
            <li key={place.slug} data-reveal style={{ '--i': i }}>
              {place.cover && <div className={s.photo}><Photo media={place.cover} sizes="(max-width: 820px) 92vw, 60vw" /></div>}
              <div className={s.facts}>
                <h3>{place.name}</h3>
                <p className={s.price}><b>{formatPrice(place.fromPrice, lang)}</b> {words.night}</p>
                <Link href={localePath(lang, `/services/apartments/${place.slug}`)}>{words.see}</Link>
              </div>
            </li>
          ))}
        </ul>
        <Link className={`button ${s.all}`} data-kind="quiet" href={localePath(lang, '/services/apartments')}>{words.all}</Link>
      </div>
    </Reveal>
  );
}
