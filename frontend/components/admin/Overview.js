'use client';

import Link from 'next/link';
import { useState } from 'react';
import { addDays, cairoToday } from '@/lib/dates';
import { useApi } from '@/lib/admin/hooks';
import { useAdmin } from './AdminContext';
import BookingDetails from './bookings/BookingDetails';
import BookingTable from './bookings/BookingTable';
import s from './bookings/bookings.module.css';
import { Icon } from './icons';
import { Empty, Loaded, PageHead } from './kit';
import kit from './kit.module.css';
import { useCounters } from './Shell';

export default function Overview() {
  const { w, to } = useAdmin();
  const counters = useCounters();
  const [open, setOpen] = useState(null);
  const today = cairoToday();
  const week = addDays(today, 7);
  const latest = useApi('/bookings?pageSize=10');
  const next = useApi(`/bookings?status=CONFIRMED&from=${today}&to=${week}&pageSize=10`);

  const counts = [
    ['pendingBookings', w.overview.pending, '/bookings?status=PENDING', true],
    ['pendingReviews', w.overview.reviews, '/reviews', true],
    ['todayStarts', w.overview.today, `/bookings?status=CONFIRMED&from=${today}&to=${today}`],
    ['upcoming7Days', w.overview.week, `/bookings?status=CONFIRMED&from=${addDays(today, 1)}&to=${week}`],
  ];

  return (
    <>
      <PageHead title={w.overview.title}>
        <Link className="button" href={to('/bookings/new')}><Icon name="plus" />{w.bookings.add}</Link>
      </PageHead>
      <div className={s.counts}>
        {counts.map(([key, name, href, waits]) => (
          <Link key={key} href={to(href)} data-now={(waits && counters?.[key] > 0) || undefined}><b>{counters?.[key] ?? '–'}</b>{name}</Link>
        ))}
      </div>
      <div className={s.list}><h2>{w.overview.arrivals}</h2></div>
      <Loaded from={next} rows={2}>
        {({ data }) => (data.length ? <BookingTable label={w.overview.arrivals} bookings={data} onOpen={setOpen} /> : <Empty>{w.overview.noArrivals}</Empty>)}
      </Loaded>
      <div className={s.list}>
        <h2>{w.overview.latest}</h2>
        <Link className={kit.link} href={to('/bookings')}>{w.overview.all}</Link>
      </div>
      <Loaded from={latest}>
        {({ data }) => (data.length ? <BookingTable label={w.overview.latest} bookings={data} onOpen={setOpen} /> : <Empty>{w.bookings.emptyAll}</Empty>)}
      </Loaded>
      {open && <BookingDetails id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
