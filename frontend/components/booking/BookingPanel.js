'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Field, { Choice, Stepper } from '@/components/ui/Field';
import { localePath } from '@/i18n/config';
import { api } from '@/lib/api/client';
import { countersOf, errorText, isNightly, isRoute, selectionFrom, toBody, toQuery } from '@/lib/booking';
import { addMonths, cairoToday, monthOf } from '@/lib/dates';
import { fill, formatPrice, formatTime, plural } from '@/lib/format';
import { useQuote } from '@/lib/useQuote';
import Calendar from './Calendar';
import PriceLines from './PriceLines';
import s from './BookingPanel.module.css';

const FIELD = { guests: 'adults', passengers: 'adults', adults: 'adults', children: 'children', rides: 'quantity', roomsCount: 'quantity' };

/** Days, people and the price for them, then on to the form. On phones a bar at the bottom leads here. */
export default function BookingPanel({ item, words, unit, from, lang }) {
  const panel = useRef(null);
  const [choice, setChoice] = useState(selectionFrom(useSearchParams(), item));
  const change = (part) => setChoice((old) => ({ ...old, ...part }));

  const nightly = isNightly(item);
  const today = cairoToday();
  const first = monthOf(item.availableFrom > today ? item.availableFrom : today);
  const [month, setMonth] = useState(choice.startDate > today ? monthOf(choice.startDate) : first);
  const { days, busy, failed, retry } = useDays(item.slug, month, today);

  const route = item.routes.find((entry) => entry.id === choice.routeId);
  const body = toBody(item, choice);
  const { quote, error, loading } = useQuote(body);
  const ready = body && quote && !error && !loading;

  const left = (day) => (day ? day.available ?? Infinity : 0);
  const free = (day) => left(days[day]) >= (item.category.bookingMode === 'STOCK' ? choice.quantity : 1);
  const slots = days[choice.startDate]?.slots;

  const most = { guests: item.details.maxGuests * choice.quantity, roomsCount: 100, passengers: item.details.seats * 100 };
  const label = nightly ? words.pickStay : words.pickDay;
  const hint = !choice.startDate ? (nightly ? words.startHint : words.pickDay) : nightly && !choice.endDate ? words.endHint : null;

  return (
    <>
      <section ref={panel} id="book" className={s.panel} aria-labelledby="book-title">
        <div className={s.head}>
          <h2 id="book-title">{words.title}</h2>
          <p>{from} <b>{formatPrice(item.fromPrice, lang)}</b> {unit}</p>
        </div>

        {isRoute(item) && (
          <>
            <Field as="select" label={words.route} value={choice.routeId} onChange={(e) => change({ routeId: e.target.value })}>
              {item.routes.map((r) => <option key={r.id} value={r.id}>{`${r.from} ${lang === 'ar' ? '←' : '→'} ${r.to}`}</option>)}
            </Field>
            {route?.roundTripPrice && (
              <Choice
                legend={words.trip}
                name="trip"
                value={choice.roundTrip ? 'round' : 'one'}
                onChange={(value) => change({ roundTrip: value === 'round' })}
                options={[
                  { value: 'one', label: words.oneWay, note: formatPrice(route.price, lang) },
                  { value: 'round', label: words.roundTrip, note: formatPrice(route.roundTripPrice, lang) },
                ]}
              />
            )}
          </>
        )}

        <div role="group" aria-label={label}>
          <Calendar
            lang={lang}
            words={words}
            nightly={nightly}
            minNights={item.minNights}
            free={free}
            month={month}
            onMonth={setMonth}
            firstMonth={first}
            lastMonth={item.availableTo ? monthOf(item.availableTo) : addMonths(first, 12)}
            start={choice.startDate}
            end={choice.endDate}
            onChange={change}
            busy={busy}
          />
          {failed && <p className={s.error}>{words.calendarFailed} <button type="button" onClick={retry}>{words.retry}</button></p>}
          {hint && !failed && <p className={s.hint}>{hint}{nightly && item.minNights > 1 && ` (${fill(words.minHint, { n: item.minNights })})`}</p>}
        </div>

        {item.timeSlots.length > 0 && (
          <Choice
            legend={words.time}
            name="slot"
            value={choice.timeSlotId}
            onChange={(timeSlotId) => change({ timeSlotId })}
            options={item.timeSlots.map((slot) => {
              const n = slots?.find((entry) => entry.id === slot.id)?.available ?? Infinity;
              return { value: slot.id, label: [formatTime(slot.startTime, lang), slot.label].filter(Boolean).join(' '), disabled: n === 0, note: n === 0 ? words.full : n <= 10 && fill(words.left, { n }) };
            })}
          />
        )}

        <div className={s.counters}>
          {countersOf(item).map((name) => (
            <Stepper
              key={name}
              words={words}
              label={words[name]}
              hint={
                (name === 'children' && fill(words.childHint, { price: formatPrice(item.childPrice, lang) })) ||
                (name === 'passengers' && body?.quantity > 1 && plural(words.vehicles, body.quantity, lang))
              }
              min={name === 'children' ? 0 : 1}
              max={most[name]}
              value={choice[FIELD[name]]}
              onChange={(value) => change({ [FIELD[name]]: value })}
            />
          ))}
        </div>

        <div className={s.price} aria-live="polite" data-loading={(body && loading) || undefined}>
          {error && <p className={s.error}>{errorText(error, words)}</p>}
          {body && !error && quote && <PriceLines quote={quote} words={words} lang={lang} />}
          {body && !quote && loading && <p>{words.checking}</p>}
        </div>

        {ready ? (
          <Link className="button" href={`${localePath(lang, `/book/${item.slug}`)}?${toQuery(choice)}`}>{words.next}</Link>
        ) : (
          <button type="button" className="button" disabled>{words.next}</button>
        )}
        <p className={s.note}>{words.payNote}</p>
      </section>
      <Bar panel={panel} label={words.bar} text={<>{from} <b>{formatPrice(item.fromPrice, lang)}</b> {unit}</>} />
    </>
  );
}

/** What is free from the shown month to the end of the next, so a stay can cross the turn of the month. */
function useDays(slug, month, today) {
  const [days, setDays] = useState({});
  const [done, setDone] = useState({}); // month → true, or false when it failed
  const known = done[month];

  useEffect(() => {
    if (known !== undefined) return;
    const abort = new AbortController();
    const from = `${month}-01` > today ? `${month}-01` : today;
    api(`/items/${slug}/availability?from=${from}&to=${addMonths(month, 2)}-01`, { signal: abort.signal })
      .then(({ data }) => {
        setDays((old) => ({ ...old, ...Object.fromEntries(data.map((day) => [day.date, day])) }));
        setDone((old) => ({ ...old, [month]: true }));
      })
      .catch((error) => error.name !== 'AbortError' && setDone((old) => ({ ...old, [month]: false })));
    return () => abort.abort();
  }, [slug, month, today, known]);

  return { days, busy: known === undefined, failed: known === false, retry: () => setDone((old) => ({ ...old, [month]: undefined })) };
}

/** The price and a button at the bottom of a phone's screen, until the panel itself can be seen. */
export function Bar({ panel, label, text }) {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting && entry.boundingClientRect.top > 0));
    watch.observe(panel.current);
    return () => watch.disconnect();
  }, [panel]);
  return (
    <div className={s.bar} data-shown={away || undefined} inert={!away}>
      <p>{text}</p>
      <a className="button" href="#book">{label}</a>
    </div>
  );
}
