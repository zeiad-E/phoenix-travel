import Reveal from '@/components/site/Reveal';
import TornEdge from '@/components/site/TornEdge';
import { localePath } from '@/i18n/config';
import { fill, formatPrice } from '@/lib/format';
import ServiceList from './ServiceList';
import s from './Services.module.css';

/** The categories of the API → the rows of a ServiceList. */
export const serviceRows = (categories, words, lang) =>
  categories.map((category) => ({
    slug: category.slug,
    name: category.name,
    summary: category.summary,
    cover: category.cover,
    price: category.fromPrice ? fill(words.from, { price: formatPrice(category.fromPrice, lang) }) : words.onRequest,
    action: words.open,
    href: localePath(lang, `/services/${category.slug}`),
  }));

/** Every active category from the dashboard. */
export default function Services({ lang, words, categories }) {
  return (
    <Reveal id="services" className={s.services}>
      <TornEdge seed={3} />
      <div className="wrap">
        <div className={s.head}>
          <h2 data-reveal>{words.title}</h2>
          <p data-reveal style={{ '--i': 1 }}>{words.intro}</p>
        </div>
        <ServiceList services={serviceRows(categories, words, lang)} />
      </div>
    </Reveal>
  );
}
