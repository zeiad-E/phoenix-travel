'use client';

import { useState } from 'react';
import Field from '@/components/ui/Field';
import { addDays, addMonths, cairoToday, monthOf, nightsBetween } from '@/lib/dates';
import { fill, formatDate, formatPrice } from '@/lib/format';
import { download } from '@/lib/admin/api';
import { STATUSES } from '@/lib/admin/bookings';
import { useAction, useApi, useFilters } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import { Empty, Loaded, PageHead, Table, Tabs } from '../kit';
import kit from '../kit.module.css';
import s from './more.module.css';

const MAX_DAYS = 366;

/** The first and last day of the periods people ask for most. */
function presets() {
  const today = cairoToday();
  const month = monthOf(today);
  const whole = (from, months) => [`${from}-01`, addDays(`${addMonths(from, months)}-01`, -1)];
  return { month: whole(month, 1), last: whole(addMonths(month, -1), 1), days90: [addDays(today, -89), today], year: whole(`${today.slice(0, 4)}-01`, 12) };
}

export default function Reports() {
  const { w } = useAdmin();
  const [filters, set] = useFilters();
  const [run, busy] = useAction();
  const [wrong, setWrong] = useState(null);
  const periods = presets();
  const [from, to] = filters.from && filters.to ? [filters.from, filters.to] : periods.month;
  const report = useApi(`/reports/summary?from=${from}&to=${to}`);
  const current = Object.keys(periods).find((key) => periods[key].join() === [from, to].join());

  const choose = (e) => {
    e.preventDefault();
    const next = Object.fromEntries(new FormData(e.currentTarget));
    const problem = next.to < next.from ? w.reports.wrongOrder : nightsBetween(next.from, next.to) >= MAX_DAYS ? w.reports.tooLong : null;
    setWrong(problem);
    if (!problem) set(next);
  };

  return (
    <>
      <PageHead title={w.reports.title} text={w.reports.note}>
        <button type="button" className="button" data-kind="quiet" disabled={busy} onClick={() => run(() => download(`/reports/bookings.csv?from=${from}&to=${to}`, `bookings_${from}_${to}.csv`), null)}>
          <Icon name="download" />{w.reports.csv}
        </button>
      </PageHead>
      <Tabs label={w.reports.title} value={current} options={Object.keys(periods).map((key) => [key, w.reports.presets[key]])} onChange={(key) => { setWrong(null); set({ from: periods[key][0], to: periods[key][1] }); }} />
      <form key={from + to} className={kit.filters} onSubmit={choose}>
        <Field label={w.reports.from} name="from" type="date" required defaultValue={from} />
        <Field label={w.reports.to} name="to" type="date" required defaultValue={to} error={wrong} />
        <button className="button" data-kind="quiet">{w.reports.show}</button>
      </form>
      <Loaded from={report}>{(data) => <Report report={data} />}</Loaded>
    </>
  );
}

function Report({ report }) {
  const { w, t, lang } = useAdmin();
  const { bookingsByStatus: byStatus, revenueByMonth: months } = report;
  const count = (...statuses) => statuses.reduce((sum, status) => sum + byStatus[status], 0);
  const all = count(...STATUSES);
  const income = months.reduce((sum, row) => sum + Number(row.revenue), 0);
  const price = (value) => formatPrice(value, lang);
  const percent = (rate) => `${Math.round(rate * 100)}%`;
  const country = (code) => (code ? new Intl.DisplayNames(lang, { type: 'region' }).of(code) : w.reports.unknown);
  const month = (row) => formatDate(`${row.month}-01`, lang, { month: 'short', year: 'numeric' });
  const open = report.occupancy.filter((row) => row.availableNights > 0);

  return (
    <>
      <dl className={s.figures}>
        {[
          [w.reports.revenue, price(income)],
          [w.reports.bookings, all],
          [w.reports.sold, count('CONFIRMED', 'COMPLETED')],
          [w.reports.cancelled, count('CANCELLED', 'NO_SHOW')],
          [w.reports.rating, report.reviews.average ?? '–'],
        ].map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
      </dl>
      {all === 0 && open.length === 0 && <Empty>{w.reports.empty}</Empty>}
      <div className={s.charts}>
        <Bars title={w.reports.byMonth} rows={months.map((row) => [row.month, month(row), row.revenue])} show={price} />
        <Bars title={w.reports.bookingsByMonth} rows={months.map((row) => [row.month, month(row), row.bookings])} />
        <Bars title={w.reports.revenueByCategory} rows={report.revenueByCategory.map((row) => [row.categoryId, t(row.name), row.revenue])} show={price} />
        <Bars title={w.reports.bookingsByCategory} rows={report.bookingsByCategory.map((row) => [row.categoryId, t(row.name), row.count])} />
        <Bars title={w.reports.byStatus} rows={STATUSES.map((status) => [status, w.status[status], byStatus[status]])} />
        <Bars title={w.reports.nationalities} rows={report.nationalities.map((row) => [row.nationality ?? '-', country(row.nationality), row.count])} />
        <Bars title={w.reports.payment} rows={report.revenueByPaymentMethod.map((row) => [row.paymentMethod, w.bookings[row.paymentMethod], row.revenue])} show={price} />
        <Bars title={w.reports.occupancy} whole={1} rows={open.map((row) => [row.itemId, <>{t(row.name)}<small>{[t(row.hotelName), fill(w.reports.nights, { n: row.bookedNights, all: row.availableNights })].filter(Boolean).join(lang === 'ar' ? '، ' : ', ')}</small></>, row.rate])} show={percent} />
        {report.topItems.length > 0 && (
          <div className={s.wide}>
            <h2>{w.reports.topItems}</h2>
            <Table
              named
              label={w.reports.topItems}
              head={[w.reports.service, w.reports.bookings, w.reports.revenue]}
              rows={report.topItems.map((row) => ({ key: row.itemId, cells: [t(row.name), row.bookings ?? row.count, price(row.revenue)] }))}
            />
          </div>
        )}
      </div>
    </>
  );
}

/** Bars with their numbers written next to them, so nothing waits for a mouse. rows: [[key, name, value], …] */
function Bars({ title, rows, show = String, whole }) {
  const most = whole ?? Math.max(...rows.map(([, , value]) => Number(value)));
  if (rows.length === 0 || !rows.some(([, , value]) => Number(value) > 0)) return null;
  return (
    <table className={s.chart}>
      <caption>{title}</caption>
      <tbody>
        {rows.map(([key, name, value]) => (
          <tr key={key}>
            <th scope="row">{name}</th>
            <td><div>{Number(value) > 0 && <i style={{ '--part': Number(value) / most }} />}<span>{show(value)}</span></div></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
