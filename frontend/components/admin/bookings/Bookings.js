'use client';

import Link from 'next/link';
import Field from '@/components/ui/Field';
import { query, useApi, useFilters } from '@/lib/admin/hooks';
import { STATUSES } from '@/lib/admin/bookings';
import { useAdmin } from '../AdminContext';
import { useCounters } from '../Shell';
import { Icon } from '../icons';
import { Empty, Loaded, PageHead, Pager, Tabs } from '../kit';
import kit from '../kit.module.css';
import BookingDetails from './BookingDetails';
import BookingTable from './BookingTable';

const FILTERS = ['q', 'status', 'categoryId', 'from', 'to'];

export default function Bookings() {
  const { w, t, to } = useAdmin();
  const [filters, set] = useFilters();
  const { open, ...asked } = filters;
  const list = useApi(`/bookings${query(asked)}`);
  const categories = useApi('/categories');
  const waiting = useCounters()?.pendingBookings;
  const filtered = FILTERS.some((key) => filters[key]);

  return (
    <>
      <PageHead title={w.bookings.title}>
        <Link className="button" href={to('/bookings/new')}><Icon name="plus" />{w.bookings.add}</Link>
      </PageHead>
      <Tabs
        label={w.common.status}
        value={filters.status ?? ''}
        options={[['', w.common.all], ...STATUSES.map((status) => [status, w.status[status], status === 'PENDING' ? waiting : 0])]}
        onChange={(status) => set({ status })}
      />
      <form
        key={FILTERS.map((key) => filters[key]).join()}
        className={kit.filters}
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          set({ q: new FormData(e.currentTarget).get('q').trim() });
        }}
      >
        <div data-wide>
          <Field label={w.common.search} type="search" name="q" placeholder={w.bookings.searchHint} defaultValue={filters.q} maxLength={100} />
        </div>
        <Field as="select" label={w.bookings.category} value={filters.categoryId ?? ''} onChange={(e) => set({ categoryId: e.target.value })}>
          <option value="">{w.common.all}</option>
          {categories.data?.data.map((category) => <option key={category.id} value={category.id}>{t(category.name)}</option>)}
        </Field>
        <Field label={w.bookings.from} type="date" defaultValue={filters.from} max={filters.to} onBlur={(e) => set({ from: e.target.value })} />
        <Field label={w.bookings.to} type="date" defaultValue={filters.to} min={filters.from} onBlur={(e) => set({ to: e.target.value })} />
        <button className="button" data-kind="quiet">{w.common.search}</button>
        {filtered && <button type="button" className="button" data-kind="quiet" onClick={() => set(Object.fromEntries(FILTERS.map((key) => [key, ''])))}>{w.common.clear}</button>}
      </form>
      <Loaded from={list}>
        {({ data, meta }) =>
          data.length === 0 ? (
            <Empty>{filtered ? w.bookings.empty : w.bookings.emptyAll}</Empty>
          ) : (
            <>
              <BookingTable label={w.bookings.title} bookings={data} onOpen={(id) => set({ open: id, page: filters.page })} />
              <Pager meta={meta} onPage={(page) => set({ page })} />
            </>
          )
        }
      </Loaded>
      {open && <BookingDetails id={open} onClose={() => set({ open: '', page: filters.page })} />}
    </>
  );
}
