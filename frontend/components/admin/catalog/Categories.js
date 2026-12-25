'use client';

import Link from 'next/link';
import { plural } from '@/lib/format';
import { useApi } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import { Chip, Empty, Loaded, PageHead, Table, Thumb } from '../kit';
import kit from '../kit.module.css';

export default function Categories() {
  const { w, t, lang, to } = useAdmin();
  const list = useApi('/categories');
  return (
    <>
      <PageHead title={w.categories.title}>
        <Link className="button" href={to('/categories/new')}><Icon name="plus" />{w.categories.add}</Link>
      </PageHead>
      <Loaded from={list}>
        {({ data }) =>
          data.length === 0 ? (
            <Empty>{w.categories.empty}</Empty>
          ) : (
            <Table
              label={w.categories.title}
              head={[w.common.name, w.categories.mode, w.categories.items, w.common.status]}
              rows={data.map((category) => ({
                key: category.id,
                href: to(`/categories/${category.id}`),
                cells: [
                  <span key="name" className={kit.named}><Thumb media={category.cover} />{t(category.name)}</span>,
                  w.modes[category.bookingMode],
                  plural(w.categories.count, category.itemCount, lang),
                  <Chip key="status" tone={category.active ? 'good' : 'off'}>{category.active ? w.common.shown : w.common.hidden}</Chip>,
                ],
              }))}
            />
          )
        }
      </Loaded>
    </>
  );
}
