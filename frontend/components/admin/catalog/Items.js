'use client';

import Link from 'next/link';
import Field from '@/components/ui/Field';
import { formatPrice } from '@/lib/format';
import { query, useApi, useFilters } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import { Chip, Empty, Loaded, PageHead, Pager, Table, Tabs, Thumb } from '../kit';
import kit from '../kit.module.css';

export default function Items() {
  const { w, t, lang, to } = useAdmin();
  const [filters, set] = useFilters();
  const list = useApi(`/items${query(filters)}`);
  const categories = useApi('/categories');
  const hotels = useApi('/hotels');
  const price = (item) => {
    if (item.category.bookingMode === 'ROUTE') return w.items.routes;
    return item.basePrice ? <>{formatPrice(item.basePrice, lang)}<small>{w.units[item.priceUnit]}</small></> : w.items.noPrice;
  };

  return (
    <>
      <PageHead title={w.items.title}>
        <Link className="button" href={to(`/items/new${query({ category: filters.categoryId, hotel: filters.hotelId })}`)}><Icon name="plus" />{w.items.add}</Link>
      </PageHead>
      <Tabs label={w.common.status} value={filters.archived ?? ''} options={[['', w.items.current], ['true', w.items.archivedList]]} onChange={(archived) => set({ archived })} />
      <form
        key={filters.q}
        className={kit.filters}
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          set({ q: new FormData(e.currentTarget).get('q').trim() });
        }}
      >
        <div data-wide><Field label={w.common.search} type="search" name="q" defaultValue={filters.q} maxLength={100} /></div>
        <Field as="select" label={w.items.category} value={filters.categoryId ?? ''} onChange={(e) => set({ categoryId: e.target.value })}>
          <option value="">{w.common.all}</option>
          {categories.data?.data.map((category) => <option key={category.id} value={category.id}>{t(category.name)}</option>)}
        </Field>
        {hotels.data?.data.length > 0 && (
          <Field as="select" label={w.items.hotel} value={filters.hotelId ?? ''} onChange={(e) => set({ hotelId: e.target.value })}>
            <option value="">{w.common.all}</option>
            {hotels.data.data.map((hotel) => <option key={hotel.id} value={hotel.id}>{t(hotel.name)}</option>)}
          </Field>
        )}
        <button className="button" data-kind="quiet">{w.common.search}</button>
      </form>
      <Loaded from={list}>
        {({ data, meta }) =>
          data.length === 0 ? (
            <Empty>{w.items.empty}</Empty>
          ) : (
            <>
              <Table
                label={w.items.title}
                head={[w.common.name, w.items.category, w.items.price, w.common.status]}
                rows={data.map((item) => ({
                  key: item.id,
                  href: to(`/items/${item.id}`),
                  cells: [
                    <span key="name" className={kit.named}><Thumb media={item.cover} /><span>{t(item.name)}{item.hotel && <small>{t(item.hotel.name)}</small>}</span></span>,
                    t(item.category.name),
                    <span key="price">{price(item)}</span>,
                    <span key="status" className={kit.actions}>
                      <Chip tone={item.active && !item.archivedAt ? 'good' : 'off'}>{item.archivedAt ? w.items.archivedList : item.active ? w.common.shown : w.common.hidden}</Chip>
                      {item.whatsappOnly && <Chip>{w.bookings.whatsapp}</Chip>}
                      {item.featured && <Chip tone="wait">{w.reviews.featured}</Chip>}
                    </span>,
                  ],
                }))}
              />
              <Pager meta={meta} onPage={(page) => set({ page })} />
            </>
          )
        }
      </Loaded>
    </>
  );
}
