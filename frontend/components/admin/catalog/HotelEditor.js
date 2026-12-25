'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Field from '@/components/ui/Field';
import { fill, plural } from '@/lib/format';
import { adminApi } from '@/lib/admin/api';
import { fromLines, pageFields, toLines } from '@/lib/admin/catalog';
import { toNumber, useAction, useApi, useForm } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import { Loaded, MapPin, MissingText, PageHead, readPin, Row, SaveBar, Section, TwoLang, writePin } from '../kit';
import MediaOrder from '../media/MediaOrder';
import { Showing } from './PageFields';

const EMPTY = { slug: '', name: {}, description: {}, address: {}, lat: null, lng: null, stars: null, facilities: {}, active: true, sortOrder: 0 };

export default function HotelEditor({ id }) {
  const answer = useApi(id && `/hotels/${id}`);
  return id ? <Loaded from={answer}>{({ hotel }) => <Editor hotel={hotel} />}</Loaded> : <Editor hotel={EMPTY} />;
}

function Editor({ hotel }) {
  const { w, t, lang, to, ask } = useAdmin();
  const router = useRouter();
  const [run, busy] = useAction();
  const { id } = hotel;
  const [start] = useState(() => ({ ...Object.fromEntries(Object.keys(EMPTY).map((key) => [key, hotel[key]])), pin: writePin(hotel), facilities: toLines(hotel.facilities) }));
  const form = useForm(start);

  const send = async ({ name, description, address, pin, stars, facilities, ...rest }) => {
    const { lat, lng } = readPin(pin) ?? { lat: null, lng: null };
    const body = { ...pageFields(rest), name, description, address, lat, lng, stars: toNumber(stars), facilities: fromLines(facilities) };
    if (id) await adminApi(`/hotels/${id}`, { method: 'PATCH', body });
    else router.push(to(`/hotels/${(await adminApi('/hotels', { body })).hotel.id}`));
  };
  const remove = async () => {
    const sure = await ask({ title: fill(w.common.sureDelete, { name: t(hotel.name) }), text: w.common.noUndo, action: w.common.delete });
    if (sure && (await run(() => adminApi(`/hotels/${id}`, { method: 'DELETE' }), w.common.deleted))) router.replace(to('/hotels'));
  };

  return (
    <>
      <PageHead title={id ? t(hotel.name) : w.hotels.add} back={{ href: '/hotels', name: w.hotels.title }}>
        {id && <Link className="button" data-kind="quiet" href={to(`/items?hotelId=${id}`)}>{plural(w.hotels.roomCount, hotel.roomCount, lang)}</Link>}
      </PageHead>
      <MissingText form={form} fields={[['description', w.common.description], ['address', w.hotels.address], ['facilities', w.hotels.facilities]]} />
      <form onSubmit={form.submit(send)}>
        <Section title={w.hotels.basics}>
          <TwoLang form={form} name="name" label={w.common.name} required maxLength={200} />
          <TwoLang form={form} name="description" label={w.common.description} as="textarea" maxLength={5000} />
          <Row>
            <Field as="select" label={w.hotels.stars} {...form.field('stars')}>
              <option value="">{w.hotels.noStars}</option>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </Field>
          </Row>
          <TwoLang form={form} name="facilities" label={w.hotels.facilities} hint={w.items.lineHint} as="textarea" />
        </Section>
        <Section title={w.hotels.where}>
          <TwoLang form={form} name="address" label={w.hotels.address} maxLength={300} />
          <MapPin form={form} />
        </Section>
        <Showing form={form} isNew={!id} />
        <SaveBar form={form}>
          {id && <button type="button" className="button" data-kind="quiet" disabled={busy} onClick={remove}><Icon name="trash" />{w.common.delete}</button>}
        </SaveBar>
      </form>
      {id ? <MediaOrder path={`/hotels/${id}/media`} media={hotel.media} /> : <p>{w.hotels.photosLater}</p>}
    </>
  );
}
