import Link from 'next/link';
import ReviewList from '@/components/reviews/ReviewList';
import Reveal from '@/components/site/Reveal';
import TornEdge from '@/components/site/TornEdge';
import { localePath } from '@/i18n/config';
import s from './Reviews.module.css';

export default function Reviews({ lang, title, all, words, reviews }) {
  return (
    <Reveal id="reviews" className={s.reviews}>
      <TornEdge seed={37} />
      <div className="wrap">
        <h2 data-reveal>{title}</h2>
        <ReviewList reviews={reviews} words={words} lang={lang} />
        <Link className="button" data-kind="quiet" href={localePath(lang, '/reviews')}>{all}</Link>
      </div>
    </Reveal>
  );
}
