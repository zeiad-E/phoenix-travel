'use client';

import { useRef } from 'react';
import { addDays, addMonths, monthGrid, nightsBetween, weekStart } from '@/lib/dates';
import { formatDate } from '@/lib/format';
import s from './Calendar.module.css';

/**
 * One month to choose a day in, or the nights from one day to another. `free` answers whether a day
 * can be booked. The morning a stay ends may belong to the next guest, so the last day may be taken.
 */
export default function Calendar({ lang, words, nightly, minNights, free, month, onMonth, firstMonth, lastMonth, start, end, onChange, busy }) {
  const grid = useRef(null);
  const days = monthGrid(month, lang);
  const picksEnd = nightly && start && !end;

  const fits = (day) => nightsBetween(start, day) >= minNights && Array.from({ length: nightsBetween(start, day) }, (_, i) => addDays(start, i)).every(free);
  const open = (day) => (picksEnd && day > start ? fits(day) : free(day));
  const pick = (day) => {
    if (!open(day)) return;
    onChange(picksEnd && day > start ? { startDate: start, endDate: day } : { startDate: day, endDate: null });
  };

  // One day is reached with Tab, the others with the arrows.
  const real = days.filter(Boolean);
  const entry = real.find((day) => day === start) ?? real.find(open) ?? real[0];
  const onKeyDown = (e) => {
    const forward = lang === 'ar' ? -1 : 1;
    const step = { ArrowRight: forward, ArrowLeft: -forward, ArrowDown: 7, ArrowUp: -7 }[e.key];
    const day = e.target.dataset.day;
    if (!step || !day) return;
    e.preventDefault();
    grid.current.querySelector(`[data-day="${addDays(day, step)}"]`)?.focus();
  };

  return (
    <div className={s.calendar} aria-busy={busy || undefined}>
      <div className={s.top}>
        <button type="button" aria-label={words.prevMonth} disabled={month <= firstMonth} onClick={() => onMonth(addMonths(month, -1))}><Chevron back /></button>
        <p aria-live="polite">{formatDate(`${month}-01`, lang, { month: 'long', year: 'numeric' })}</p>
        <button type="button" aria-label={words.nextMonth} disabled={month >= lastMonth} onClick={() => onMonth(addMonths(month, 1))}><Chevron /></button>
      </div>
      <div className={s.week} aria-hidden="true">
        {Array.from({ length: 7 }, (_, i) => {
          const day = addDays('2023-01-01', weekStart(lang) + i); // a Sunday
          return <span key={day}>{formatDate(day, lang, { weekday: lang === 'ar' ? 'narrow' : 'short' })}</span>;
        })}
      </div>
      <div ref={grid} className={s.days} onKeyDown={onKeyDown}>
        {days.map((day, i) =>
          day ? (
            <button
              key={day}
              type="button"
              data-day={day}
              tabIndex={day === entry ? 0 : -1}
              aria-label={`${formatDate(day, lang)}${open(day) ? '' : `, ${words.taken}`}`}
              aria-disabled={!open(day) || undefined}
              aria-pressed={day === start || day === end}
              data-between={(end && day > start && day < end) || undefined}
              data-edge={(end && ((day === start && 'start') || (day === end && 'end'))) || undefined}
              onClick={() => pick(day)}
            >
              {Number(day.slice(8))}
            </button>
          ) : (
            <span key={i} />
          ),
        )}
      </div>
    </div>
  );
}

const Chevron = ({ back }) => (
  <svg className={back ? s.back : undefined} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m9 5 7 7-7 7" />
  </svg>
);
