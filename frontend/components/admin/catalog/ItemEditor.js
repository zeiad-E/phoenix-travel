'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import Field from '@/components/ui/Field';
import { localePath } from '@/i18n/config';
import { adminApi } from '@/lib/admin/api';
import { addDays } from '@/lib/dates';
import { fill } from '@/lib/format';
import { depositOf, fromLines, pageFields, toLines } from '@/lib/admin/catalog';
import { detailsOf, PRICE_UNITS } from '@/lib/admin/details';
import { toNumber, toText, useAction, useApi, useForm } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import { Deposit, Empty, FormCheck, Loaded, MapPin, MissingText, PageHead, readPin, Row, SaveBar, Section, TwoLang, writePin } from '../kit';
import kit from '../kit.module.css';
import MediaOrder from '../media/MediaOrder';
import DetailFields from './DetailFields';
import { Blocks, PriceRules, Routes, Slots } from './ItemParts';
import { Seo, Showing } from './PageFields';

const NIGHTLY = ['STOCK', 'UNIT'];
const COUNTED = ['STOCK', 'UNIT', 'ROUTE'];

const EMPTY = {
  slug: '', hotelId: '', name: {}, summary: {}, description: {}, included: {}, excluded: {}, address: {}, lat: null, lng: null, basePrice: '', childPrice: '', priceUnit: '', availableFrom: '', availableTo: '', stockQuantity: 1, capacity: '', minNights: 1, checkInTime: '', checkOutTime: '', whatsappOnly: false, details: {}, policy: {}, depositType: '', depositValue: '', active: false, featured: false, sortOrder: 0, seo: {},
};

export default function ItemEditor({ id }) {
  const { w } = useAdmin();
  const answer = useApi(id && `/items/${id}`);
  const hotels = useApi('/hotels');
  if (id) return <Loaded from={answer}>{({ item }) => <Loaded from={hotels}>{({ data }) => <Editor item={item} category={item.category} hotels={data} />}</Loaded>}</Loaded>;
  return (
    <>
      <PageHead title={w.items.add} back={{ href: '/items', name: w.items.title }} />
      <Loaded from={hotels}>{({ data }) => <NewItem hotels={data} />}</Loaded>
    </>
  );
}

/** The category comes first: it decides what else there is to fill in. */
function NewItem({ hotels }) {
  const { w, t, to } = useAdmin();
  const params = useSearchParams();
  const categories = useApi('/categories');
  const [categoryId, setCategoryId] = useState(params.get('category') ?? '');
  return (
    <Loaded from={categories}>
      {({ data }) => {
        const category = data.find((entry) => entry.id === categoryId);
        const needsHotel = category?.bookingMode === 'STOCK' && hotels.length === 0;
        return (
          <>
            <Section title={w.items.category}>
              <Field as="select" label={w.items.pickCategory} value={category?.id ?? ''} hint={category && w.modes[category.bookingMode]} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="" disabled>{w.common.choose}</option>
                {data.map((entry) => <option key={entry.id} value={entry.id}>{t(entry.name)}</option>)}
              </Field>
            </Section>
            {needsHotel && <Empty><p>{w.items.needHotel}</p><Link className="button" href={to('/hotels/new')}>{w.hotels.add}</Link></Empty>}
            {category && !needsHotel && <Editor key={category.id} item={{ ...EMPTY, hotelId: params.get('hotel') ?? '', priceUnit: PRICE_UNITS[category.bookingMode][0] }} category={category} hotels={hotels} />}
          </>
        );
      }}
    </Loaded>
  );
}

function Editor({ item, category, hotels }) {
  const { w, t, lang, to, ask, say } = useAdmin();
  const router = useRouter();
  const [run, busy] = useAction();
  const { id } = item;
  const mode = category.bookingMode;
  const nightly = NIGHTLY.includes(mode);
  const [start] = useState(() => ({
    ...Object.fromEntries(Object.keys(EMPTY).map((key) => [key, item[key] ?? EMPTY[key]])),
    included: toLines(item.included),
    excluded: toLines(item.excluded),
    pin: writePin(item),
    availableTo: item.availableTo ? addDays(item.availableTo, -1) : '', // the API's end is the day after
  }));
  const form = useForm(start);
  const { value } = form;
  const units = PRICE_UNITS[mode];
  const hasChildPrice = mode === 'ACTIVITY' && value.priceUnit !== 'PER_RIDE';

  const send = async (typed) => {
    const { lat, lng } = readPin(typed.pin) ?? { lat: null, lng: null };
    const { name, summary, description, address, policy, seo, priceUnit, whatsappOnly, featured } = typed;
    const body = {
      ...pageFields(typed), ...depositOf(typed), name, summary, description, address, policy, seo, priceUnit, whatsappOnly, featured, lat, lng,
      included: fromLines(typed.included),
      excluded: fromLines(typed.excluded),
      hotelId: mode === 'STOCK' ? typed.hotelId : null,
      basePrice: mode === 'ROUTE' ? null : toText(typed.basePrice),
      childPrice: hasChildPrice ? toText(typed.childPrice) : null,
      availableFrom: typed.availableFrom || null,
      availableTo: typed.availableTo ? addDays(typed.availableTo, 1) : null,
      stockQuantity: toNumber(typed.stockQuantity) ?? 1,
      capacity: mode === 'ACTIVITY' ? toNumber(typed.capacity) : null,
      minNights: toNumber(typed.minNights) ?? 1,
      checkInTime: typed.checkInTime || null,
      checkOutTime: typed.checkOutTime || null,
      details: detailsOf(mode, typed.details),
    };
    if (id) await adminApi(`/items/${id}`, { method: 'PATCH', body });
    else router.push(to(`/items/${(await adminApi('/items', { body: { ...body, categoryId: category.id } })).item.id}`));
  };
  const copy = () =>
    run(async () => {
      const { item: made } = await adminApi(`/items/${id}/duplicate`, { method: 'POST' });
      router.push(to(`/items/${made.id}`));
    }, w.items.duplicated);
  const remove = async () => {
    if (!(await ask({ title: fill(w.items.sureDelete, { name: t(item.name) }), text: w.items.deleteText, action: w.common.delete }))) return;
    let kept;
    if (await run(async () => (kept = await adminApi(`/items/${id}`, { method: 'DELETE' })), null)) {
      say(kept?.archived ? w.items.wasArchived : w.common.deleted);
      router.replace(to('/items'));
    }
  };

  const texts = [
    ['summary', w.common.summary], ['description', w.common.description], ['included', w.items.included], ['excluded', w.items.excluded], ['address', w.items.address], ['policy', w.categories.policyText], ['seo.title', w.seo.seoTitle], ['seo.description', w.seo.seoDescription],
    ...['building', 'bedType', 'meetingPoint', 'indicativePrice', 'schedule'].map((name) => [`details.${name}`, w.items.d[name]]),
  ];

  return (
    <>
      {id && (
        <PageHead title={t(item.name)} text={t(category.name)} back={{ href: '/items', name: w.items.title }}>
          {item.active && !item.archivedAt && <a className="button" data-kind="quiet" href={localePath(lang, `/services/${category.slug}/${item.slug}`)} target="_blank" rel="noreferrer"><Icon name="site" />{w.common.view}</a>}
          <button type="button" className="button" data-kind="quiet" disabled={busy} onClick={copy}><Icon name="copy" />{w.items.duplicate}</button>
        </PageHead>
      )}
      {item.archivedAt && <div className={kit.notice}><Icon name="warning" /><p>{w.items.archived}</p></div>}
      <MissingText form={form} fields={texts} />
      <form onSubmit={form.submit(send, id ? w.common.saved : w.items.createdNext)}>
        <Section title={w.items.basics}>
          {mode === 'STOCK' && (
            <Field as="select" label={w.items.hotel} required {...form.field('hotelId')}>
              <option value="" disabled>{w.common.choose}</option>
              {hotels.map((hotel) => <option key={hotel.id} value={hotel.id}>{t(hotel.name)}</option>)}
            </Field>
          )}
          <TwoLang form={form} name="name" label={w.common.name} required maxLength={200} />
          <TwoLang form={form} name="summary" label={w.common.summary} as="textarea" maxLength={500} />
          <TwoLang form={form} name="description" label={w.common.description} as="textarea" maxLength={5000} />
          <TwoLang form={form} name="included" label={w.items.included} hint={w.items.lineHint} as="textarea" />
          <TwoLang form={form} name="excluded" label={w.items.excluded} hint={w.items.lineHint} as="textarea" />
        </Section>

        <Section title={w.items.details}><DetailFields form={form} mode={mode} /></Section>

        <Section title={w.items.pricing} text={mode === 'ROUTE' ? w.items.routePrices : w.items.priceHint}>
          <Row>
            {mode !== 'ROUTE' && <Field label={`${w.items.basePrice} (${w.common.egp})`} inputMode="decimal" dir="ltr" {...form.field('basePrice')} />}
            {units.length > 1 && (
              <Field as="select" label={w.items.priceUnit} {...form.field('priceUnit')}>
                {units.map((unit) => <option key={unit} value={unit}>{w.units[unit]}</option>)}
              </Field>
            )}
            {hasChildPrice && <Field label={`${w.items.childPrice} (${w.common.egp})`} hint={w.items.childHint} inputMode="decimal" dir="ltr" {...form.field('childPrice')} />}
          </Row>
        </Section>

        {mode !== 'INQUIRY' && (
          <Section title={w.items.rules} text={w.items.windowHint}>
            <Row>
              {COUNTED.includes(mode) && <Field label={w.items.stockQuantity} hint={w.items.stockHint[mode]} type="number" min="1" max="1000" required {...form.field('stockQuantity')} />}
              {mode === 'ACTIVITY' && <Field label={w.items.capacity} hint={w.items.capacityHint} type="number" min="1" max="100000" {...form.field('capacity')} />}
              {nightly && <Field label={w.items.minNights} type="number" min="1" max="365" required {...form.field('minNights')} />}
            </Row>
            <Row>
              {nightly && <Field label={w.items.checkInTime} type="time" {...form.field('checkInTime')} />}
              {nightly && <Field label={w.items.checkOutTime} type="time" {...form.field('checkOutTime')} />}
              <Field label={w.items.availableFrom} type="date" {...form.field('availableFrom')} />
              <Field label={w.items.availableTo} type="date" min={value.availableFrom} {...form.field('availableTo')} />
            </Row>
          </Section>
        )}

        <Section title={w.items.where}>
          <TwoLang form={form} name="address" label={w.items.address} maxLength={300} />
          <MapPin form={form} />
        </Section>
        <Section title={w.items.policy} text={w.items.policyHint}>
          <Deposit form={form} inherit />
          <TwoLang form={form} name="policy" label={w.categories.policyText} as="textarea" maxLength={5000} />
        </Section>
        <Showing form={form} isNew={!id}>
          <FormCheck form={form} name="featured" label={w.common.featured} />
          <FormCheck form={form} name="whatsappOnly" label={w.common.whatsappOnly} />
        </Showing>
        <Seo form={form} />
        <SaveBar form={form}>
          {id && !item.archivedAt && <button type="button" className="button" data-kind="quiet" disabled={busy} onClick={remove}><Icon name="trash" />{w.common.delete}</button>}
        </SaveBar>
      </form>

      {id && (
        <>
          {mode === 'ROUTE' && <Routes item={item} />}
          {mode === 'ACTIVITY' && <Slots item={item} />}
          {nightly && <PriceRules item={item} />}
          {nightly && <Blocks item={item} />}
          <MediaOrder path={`/items/${id}/media`} media={item.media} />
        </>
      )}
    </>
  );
}
