'use client';

import Link from 'next/link';
import Stars from '@/components/ui/Stars';
import { fill, plural } from '@/lib/format';
import { useApi } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import { Chip, Empty, Loaded, PageHead, Table, Thumb } from '../kit';
import kit from '../kit.module.css';

export default function Hotels() {
  const { w, t, lang, to } = useAdmin();
  const list = useApi('/hotels');
  return (
    <>
      <PageHead title={w.hotels.title}>
        <Link className="button" href={to('/hotels/new')}><Icon name="plus" />{w.hotels.add}</Link>
      </PageHead>
      <Loaded from={list}>
        {({ data }) =>
          data.length === 0 ? (
            <Empty>{w.hotels.empty}</Empty>
          ) : (
            <Table
              label={w.hotels.title}
              head={[w.common.name, w.hotels.stars, w.hotels.rooms, w.common.status]}
              rows={data.map((hotel) => ({
                key: hotel.id,
                href: to(`/hotels/${hotel.id}`),
                cells: [
                  <span key="name" className={kit.named}><Thumb media={hotel.media.find((entry) => entry.isCover) ?? hotel.media[0]} /><span>{t(hotel.name)}<small>{t(hotel.address)}</small></span></span>,
                  hotel.stars ? <Stars key="stars" value={hotel.stars} label={fill(w.reviews.stars, { n: hotel.stars })} /> : w.hotels.noStars,
                  plural(w.hotels.roomCount, hotel.roomCount, lang),
                  <Chip key="status" tone={hotel.active ? 'good' : 'off'}>{hotel.active ? w.common.shown : w.common.hidden}</Chip>,
                ],
              }))}
            />
          )
        }
      </Loaded>
    </>
  );
}
