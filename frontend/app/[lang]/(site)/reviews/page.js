import Link from 'next/link';
import { notFound } from 'next/navigation';
import ReviewForm from '@/components/reviews/ReviewForm';
import ReviewList from '@/components/reviews/ReviewList';
import PageHead from '@/components/site/PageHead';
import Sheet from '@/components/site/Sheet';
import Stars from '@/components/ui/Stars';
import { localePath } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { apiServer } from '@/lib/api/server';
import { countryList } from '@/lib/countries';
import { fill, plural } from '@/lib/format';
import { pageMeta } from '@/lib/seo';
import s from './reviews.module.css';

const PAGE_SIZE = 12;
const pageOf = async (searchParams) => Math.max(1, Math.trunc(Number((await searchParams).page)) || 1);

export async function generateMetadata({ params, searchParams }) {
  const { lang } = await params;
  const page = await pageOf(searchParams);
  const { reviews } = await getDictionary(lang);
  return pageMeta({ lang, path: page > 1 ? `/reviews?page=${page}` : '/reviews', title: reviews.title, description: reviews.text });
}

export default async function ReviewsPage({ params, searchParams }) {
  const { lang } = await params;
  const page = await pageOf(searchParams);
  const words = await getDictionary(lang);
  const w = words.reviews;
  const [{ data, meta }, summary, categories] = await Promise.all([
    apiServer(`/reviews?page=${page}&pageSize=${PAGE_SIZE}`, { lang, required: true }),
    apiServer('/reviews/summary', { lang }),
    apiServer('/categories', { lang }),
  ]);
  const pages = Math.max(1, Math.ceil(meta.total / PAGE_SIZE));
  if (page > pages) notFound();
  const lists = await Promise.all((categories?.data ?? []).map(({ slug }) => apiServer(`/categories/${slug}?pageSize=100`, { lang })));
  const items = lists.flatMap((list) => list?.items.data.map(({ id, name }) => ({ id, name })) ?? []);
  const link = (n) => `${localePath(lang, '/reviews')}${n > 1 ? `?page=${n}` : ''}`;

  return (
    <>
      <PageHead lang={lang} words={words} hour="sunrise" title={w.title} text={w.text}>
        {summary?.count > 0 && (
          <p className={s.average}>
            <Stars value={summary.average} label={plural(w.stars, Math.round(summary.average), lang)} />
            <span>{fill(w.average, { n: summary.average })}</span>
            <span>{plural(w.count, summary.count, lang)}</span>
          </p>
        )}
      </PageHead>
      <Sheet seed={23}>
        {data.length > 0 ? <ReviewList reviews={data} words={w} lang={lang} /> : <p>{w.empty}</p>}
        {pages > 1 && (
          <nav className={s.pages} aria-label={w.pages}>
            {page > 1 && <Link className="button" data-kind="quiet" rel="prev" href={link(page - 1)}>{w.newer}</Link>}
            {page < pages && <Link className="button" data-kind="quiet" rel="next" href={link(page + 1)}>{w.older}</Link>}
          </nav>
        )}
      </Sheet>
      <Sheet seed={31} tone="foam" id="write" className={s.write}>
        <div>
          <h2>{w.write}</h2>
          <p>{w.writeText}</p>
        </div>
        <ReviewForm words={w} items={items} countries={countryList(lang)} lang={lang} />
      </Sheet>
    </>
  );
}
