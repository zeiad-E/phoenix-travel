'use client';

import Link from 'next/link';
import { Fragment, useState } from 'react';
import Field from '@/components/ui/Field';
import { addDays, addMonths, cairoToday, monthOf, nightsBetween } from '@/lib/dates';
import { fill, formatDate } from '@/lib/format';
import { adminApi } from '@/lib/admin/api';
import { shortDate } from '@/lib/admin/bookings';
import { useAction, useApi, useFilters } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import { Dialog, Empty, Loaded, PageHead } from '../kit';
import kit from '../kit.module.css';
import BlockForm from './BlockForm';
import BookingDetails from './BookingDetails';
import s from './OccupancyCalendar.module.css';

/** Rooms and apartments down the side, the nights of a month across, and who has them. */
export default function OccupancyCalendar() {
  const { w, t, lang, to } = useAdmin();
  const [{ month = monthOf(cairoToday()), categoryId = '' }, set] = useFilters();
  const [run, busy] = useAction();
  const [booking, setBooking] = useState(null);
  const [closing, setClosing] = useState(null); // { item, day }
  const [block, setBlock] = useState(null); // { item, ...block }

  const first = `${month}-01`;
  const end = `${addMonths(month, 1)}-01`;
  const today = cairoToday();
  const calendar = useApi(`/calendar?from=${first}&to=${end}${categoryId && `&categoryId=${categoryId}`}`);
  const categories = useApi('/categories');
  const nightly = categories.data?.data.filter((category) => ['STOCK', 'UNIT'].includes(category.bookingMode)) ?? [];
  const monthName = formatDate(first, lang, { month: 'long', year: 'numeric' });

  const open = async () => {
    if (await run(() => adminApi(`/blocks/${block.id}`, { method: 'DELETE' }), w.calendar.opened)) setBlock(null);
  };

  return (
    <>
      <PageHead title={w.calendar.title} text={w.calendar.text} />
      <div className={kit.filters}>
        <div className={s.month}>
          <button type="button" className={kit.icon} aria-label={w.calendarWords.prevMonth} onClick={() => set({ month: addMonths(month, -1) })}><Icon name="back" flip /></button>
          <h2 aria-live="polite">{monthName}</h2>
          <button type="button" className={`${kit.icon} ${kit.turned}`} aria-label={w.calendarWords.nextMonth} onClick={() => set({ month: addMonths(month, 1) })}><Icon name="back" flip /></button>
        </div>
        {month !== monthOf(today) && <button type="button" className="button" data-kind="quiet" onClick={() => set({ month: '' })}>{w.calendar.today}</button>}
        {nightly.length > 1 && (
          <Field as="select" label={w.bookings.category} value={categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
            <option value="">{w.common.all}</option>
            {nightly.map((category) => <option key={category.id} value={category.id}>{t(category.name)}</option>)}
          </Field>
        )}
      </div>
      <ul className={s.key} aria-label={w.calendar.legend}>
        {[['CONFIRMED', w.status.CONFIRMED], ['PENDING', w.status.PENDING], ['block', w.calendar.blocked], ['closed', w.calendar.closed]].map(([kind, name]) => (
          <li key={kind}><span data-kind={kind} />{name}</li>
        ))}
      </ul>
      <Loaded from={calendar}>
        {({ data }) =>
          data.length === 0 ? (
            <Empty>{w.calendar.empty}</Empty>
          ) : (
            <div className={s.scroll} role="region" aria-label={fill(w.calendar.scroll, { month: monthName })} tabIndex={0}>
              <div className={s.grid} style={{ '--days': data[0].nights.length }}>
                <div className={s.head}>
                  <span />
                  <div className={s.cells}>
                    {data[0].nights.map(({ date }) => (
                      <span key={date} data-today={date === today || undefined}>
                        <small>{formatDate(date, lang, { weekday: lang === 'ar' ? 'narrow' : 'short' })}</small>
                        {Number(date.slice(8))}
                      </span>
                    ))}
                  </div>
                </div>
                {data.map(({ item, nights, bookings, blocks }) => (
                  <ItemRow
                    key={item.id}
                    {...{ item, nights, bookings, blocks, today }}
                    from={nights[0].date}
                    onDay={(day) => setClosing({ item, day })}
                    onBooking={setBooking}
                    onBlock={(found) => setBlock({ item, ...found })}
                  />
                ))}
              </div>
            </div>
          )
        }
      </Loaded>

      {booking && <BookingDetails id={booking} onClose={() => setBooking(null)} />}
      {closing && (
        <Dialog title={`${w.calendar.block}: ${t(closing.item.name)}`} onClose={() => setClosing(null)}>
          <BlockForm item={closing.item} start={closing.day} onDone={() => setClosing(null)}>
            <Link className="button" data-kind="quiet" href={to(`/bookings/new?item=${closing.item.id}&start=${closing.day}`)}>{w.calendar.bookThis}</Link>
          </BlockForm>
        </Dialog>
      )}
      {block && (
        <Dialog title={`${w.calendar.blocked}: ${t(block.item.name)}`} small onClose={() => setBlock(null)}>
          <p>{fill(w.bookings.stay, { from: shortDate(block.startDate, lang), to: shortDate(addDays(block.endDate, -1), lang) })}</p>
          {block.note && <p>{block.note}</p>}
          <div className={kit.actions}><button type="button" className="button" disabled={busy} onClick={open}>{w.calendar.open}</button></div>
        </Dialog>
      )}
    </>
  );
}

function ItemRow({ item, nights, bookings, blocks, today, from, onDay, onBooking, onBlock }) {
  const { w, t, lang } = useAdmin();
  const many = item.stockQuantity > 1;
  const place = ({ startDate, endDate }) => {
    const start = Math.max(0, nightsBetween(from, startDate));
    const end = Math.min(nights.length, nightsBetween(from, endDate));
    return { gridColumn: `${start + 1} / ${end + 1}` };
  };
  const covers = (date) => ({ startDate, endDate }) => startDate <= date && date < endDate;
  // Nothing left, and nobody has it: outside the dates the place is open.
  const closed = ({ date, available }) => available === 0 && ![...bookings, ...blocks].some(covers(date));

  return (
    <div className={s.item}>
      <div className={s.name}>
        <b>{t(item.name)}</b>
        {item.hotel && <small>{t(item.hotel.name)}</small>}
      </div>
      <div className={s.track}>
        <div className={s.cells}>
          {nights.map((night) => {
            const shut = closed(night);
            const state = shut ? w.calendar.closed : night.available === 0 ? w.calendar.full : many ? fill(w.calendar.left, { n: night.available }) : w.calendar.free;
            return (
              <button
                key={night.date}
                type="button"
                tabIndex={night.available === 0 ? -1 : 0}
                disabled={night.available === 0}
                data-closed={shut || undefined}
                data-past={night.date < today || undefined}
                data-today={night.date === today || undefined}
                aria-label={`${formatDate(night.date, lang)}: ${state}`}
                onClick={() => onDay(night.date)}
              >
                {many && !shut && <small>{night.available}</small>}
              </button>
            );
          })}
        </div>
        <div className={s.bars} data-many={many || undefined}>
          {bookings.map((row) => (
            <button key={row.id} type="button" className={s.bar} data-kind={row.status} style={place(row)} title={`${row.customerName}, ${w.status[row.status]}`} onClick={() => onBooking(row.id)}>
              <span>{row.customerName}{row.quantity > 1 && <Fragment> ×{row.quantity}</Fragment>}</span>
            </button>
          ))}
          {blocks.map((row) => (
            <button key={row.id} type="button" className={s.bar} data-kind="block" style={place(row)} title={row.note ?? w.calendar.blocked} onClick={() => onBlock(row)}>
              <span>{row.note || w.calendar.blocked}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
