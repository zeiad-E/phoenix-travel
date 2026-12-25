import Link from 'next/link';
import Photo from '@/components/site/Photo';
import { FactIcon } from '@/components/site/icons';
import s from './ItemRow.module.css';

/** One place, trip or hotel in a list: a large photo, what to know, the price. The whole row opens its page. */
export default function ItemRow({ row, query = '', see }) {
  const tall = row.cover && row.cover.height > row.cover.width;
  return (
    <article className={s.row} data-tall={tall || undefined} data-bare={!row.cover || undefined}>
      {row.cover && (
        <div className={s.photo}>
          <Photo media={row.cover} sizes="(max-width: 820px) 92vw, 44rem" />
        </div>
      )}
      <div className={s.words}>
        <h2><Link href={`${row.href}${query}`}>{row.name}</Link></h2>
        {row.summary && <p>{row.summary}</p>}
        {row.facts?.length > 0 && (
          <ul className={s.facts}>
            {row.facts.map(([icon, text]) => <li key={text}><FactIcon name={icon} />{text}</li>)}
          </ul>
        )}
        <p className={s.end}>
          <span className={s.price}>{row.from} <b>{row.price}</b> {row.unit}</span>
          <span className={s.see} aria-hidden="true">{see}</span>
        </p>
      </div>
    </article>
  );
}
