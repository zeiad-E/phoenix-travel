'use client';

import { useState } from 'react';
import Field from '@/components/ui/Field';
import { api } from '@/lib/api/client';
import { addDays, cairoToday } from '@/lib/dates';
import { fill, formatDate, plural, whatsappLink } from '@/lib/format';
import ItemRow from './ItemRow';
import list from './ItemRow.module.css';
import s from './StayList.module.css';

/**
 * Apartments, rooms or hotels, with a search for the ones that are free on some nights. The list is
 * complete without JavaScript; a search hides the rows the API does not give back. `hotels` means the
 * rows are hotels, kept when one of their rooms is free. The dates go along to the page that opens.
 */
export default function StayList({ rows, category, hotels = false, lang, words, see, phone }) {
  const [found, setFound] = useState(null); // { slugs, start, end, guests }
  const [state, setState] = useState('idle'); // idle | loading | badDates | failed
  const [start, setStart] = useState('');
  const today = cairoToday();

  async function search(e) {
    e.preventDefault();
    const { from, to, guests } = Object.fromEntries(new FormData(e.currentTarget));
    if (!(from < to)) return setState('badDates');
    setState('loading');
    try {
      const query = new URLSearchParams({ from, to, pageSize: 100, ...(guests && { guests }) });
      const { items } = await api(`/categories/${category}?${query}`);
      setFound({ slugs: new Set(items.data.map((item) => (hotels ? item.hotel?.slug : item.slug))), from, to, guests });
      setState('idle');
    } catch {
      setState('failed');
    }
  }

  const shown = found ? rows.filter((row) => found.slugs.has(row.slug)) : rows;
  const query = found ? `?${new URLSearchParams({ start: found.from, end: found.to, ...(found.guests && { adults: found.guests }) })}` : '';

  return (
    <>
      <form className={s.search} onSubmit={search} onReset={() => { setFound(null); setState('idle'); setStart(''); }}>
        <h2>{words.title}</h2>
        <Field label={words.checkIn} name="from" type="date" min={today} required onChange={(e) => setStart(e.target.value)} />
        <Field label={words.checkOut} name="to" type="date" min={addDays(start || today, 1)} required />
        <Field as="select" label={words.guests} name="guests" defaultValue="">
          <option value="">{words.any}</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n}>{n}</option>)}
        </Field>
        <button className="button" disabled={state === 'loading'}>{words.submit}</button>
        <p className={s.answer} role="status">
          {state === 'loading' && words.loading}
          {state === 'badDates' && words.badDates}
          {state === 'failed' && words.failed}
          {state === 'idle' && found && shown.length > 0 && plural(words.found, shown.length, lang)}
          {state === 'idle' && found && <button type="reset">{words.reset}</button>}
        </p>
      </form>

      {shown.length > 0 ? (
        <div className={list.list}>
          {shown.map((row) => <ItemRow key={row.slug} row={row} query={query} see={see} />)}
        </div>
      ) : (
        <div className={s.none}>
          <p>{words.none}</p>
          {phone && (
            <a className="button" data-kind="whatsapp" target="_blank" rel="noreferrer" href={whatsappLink(phone, fill(words.askText, { from: formatDate(found.from, lang), to: formatDate(found.to, lang) }))}>
              {words.ask}
            </a>
          )}
        </div>
      )}
    </>
  );
}
