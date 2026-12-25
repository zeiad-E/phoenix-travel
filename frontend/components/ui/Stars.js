import { StarIcon } from '@/components/site/icons';
import s from './Stars.module.css';

/** A rating as five stars, read out as `label`. */
export default function Stars({ value, label }) {
  return (
    <span className={s.stars} role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => <StarIcon key={n} data-on={n <= Math.round(value) || undefined} />)}
    </span>
  );
}
