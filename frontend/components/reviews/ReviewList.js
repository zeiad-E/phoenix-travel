import Flag from '@/components/ui/Flag';
import Stars from '@/components/ui/Stars';
import { formatDate, plural } from '@/lib/format';
import s from './ReviewList.module.css';

/** Reviews in the language they were written in; the browser finds each one's direction itself. */
export default function ReviewList({ reviews, words, lang }) {
  const countries = new Intl.DisplayNames(lang, { type: 'region' });
  return (
    <ul className={s.list}>
      {reviews.map((review) => (
        <li key={review.id}>
          <Stars value={review.rating} label={plural(words.stars, review.rating, lang)} />
          <blockquote dir="auto">{review.comment}</blockquote>
          <p className={s.who}>
            {review.country && <Flag code={review.country} name={countries.of(review.country)} />}
            <b><bdi>{review.name}</bdi></b>
            <span>{[review.item?.name ?? review.category?.name, formatDate(review.createdAt.slice(0, 10), lang, { month: 'long', year: 'numeric' })].filter(Boolean).join(lang === 'ar' ? '، ' : ', ')}</span>
          </p>
          {review.reply && (
            <div className={s.reply}>
              <p><b>{words.reply}</b></p>
              <p dir="auto">{review.reply}</p>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
