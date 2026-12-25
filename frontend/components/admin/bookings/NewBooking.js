'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import PriceLines from '@/components/booking/PriceLines';
import Field, { Check, Choice } from '@/components/ui/Field';
import { countersOf, isNightly, isRoute, toBody } from '@/lib/booking';
import { countryList } from '@/lib/countries';
import { addDays } from '@/lib/dates';
import { fill, formatTime } from '@/lib/format';
import { useQuote } from '@/lib/useQuote';
import { adminApi } from '@/lib/admin/api';
import { toNumber, toText, useApi, useForm } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Empty, FormCheck, Loaded, PageHead, Row } from '../kit';
import s from './bookings.module.css';

/** A booking the office takes by phone or WhatsApp. */
export default function NewBooking() {
  const { w, t } = useAdmin();
  const params = useSearchParams();
  const [itemId, setItemId] = useState(params.get('item') ?? '');
  const items = useApi('/items?pageSize=100');
  const item = useApi(itemId && `/items/${itemId}`);

  return (
    <>
      <PageHead title={w.bookings.newTitle} text={w.bookings.newText} back={{ href: '/bookings', name: w.bookings.title }} />
      <Loaded from={items}>
        {({ data }) => {
          if (data.length === 0) return <Empty>{w.bookings.noItems}</Empty>;
          const groups = [...new Set(data.map((entry) => entry.category.id))].map((id) => data.filter((entry) => entry.category.id === id));
          return (
            <>
              <div className={s.group}>
                <Field as="select" label={w.bookings.item} value={itemId} onChange={(e) => setItemId(e.target.value)}>
                  <option value="" disabled>{w.common.choose}</option>
                  {groups.map((group) => (
                    <optgroup key={group[0].category.id} label={t(group[0].category.name)}>
                      {group.map((entry) => <option key={entry.id} value={entry.id}>{[t(entry.hotel?.name), t(entry.name)].filter(Boolean).join(': ')}</option>)}
                    </optgroup>
                  ))}
                </Field>
              </div>
              {itemId && <Loaded key={itemId} from={item}>{({ item: found }) => found.id === itemId && <BookingForm item={found} start={params.get('start')} />}</Loaded>}
            </>
          );
        }}
      </Loaded>
    </>
  );
}

function BookingForm({ item: raw, start }) {
  const { w, t, lang, to } = useAdmin();
  const router = useRouter();
  const open = (list) => list.filter((entry) => entry.active);
  const item = { ...raw, routes: open(raw.routes), timeSlots: open(raw.timeSlots) };
  const nightly = isNightly(item);
  const counters = countersOf(item);

  const form = useForm({
    startDate: start ?? '', endDate: start && nightly ? addDays(start, item.minNights) : '', quantity: '1', adults: '1', children: '0',
    timeSlotId: item.timeSlots[0]?.id ?? '', routeId: item.routes[0]?.id ?? '', roundTrip: false, pickupAddress: '', pickupTime: '',
    customerName: '', customerPhone: '+20', phoneIsWhatsapp: true, customerEmail: '', nationality: '', notes: '', internalNotes: '', status: 'CONFIRMED',
  });
  const { value } = form;

  const choice = toBody(item, {
    startDate: value.startDate,
    endDate: (nightly && value.endDate > value.startDate && value.endDate) || null,
    quantity: toNumber(value.quantity) || 1,
    adults: toNumber(value.adults) || 1,
    children: toNumber(value.children) || 0,
    timeSlotId: value.timeSlotId || null,
    routeId: value.routeId || null,
    roundTrip: value.roundTrip,
  });
  const { quote, error, loading } = useQuote(choice);

  const send = async () => {
    const { booking } = await adminApi('/bookings', {
      body: {
        ...(choice ?? { itemId: item.id, startDate: value.startDate }),
        pickupAddress: toText(value.pickupAddress),
        pickupTime: value.pickupTime || null,
        customerName: value.customerName,
        customerPhone: value.customerPhone,
        phoneIsWhatsapp: value.phoneIsWhatsapp,
        customerEmail: toText(value.customerEmail),
        nationality: value.nationality || null,
        notes: toText(value.notes),
        internalNotes: toText(value.internalNotes),
        status: value.status,
      },
    });
    router.push(to(`/bookings?open=${booking.id}`));
  };

  const number = (name, label, min) => <Field key={name} label={label} type="number" min={min} max="500" required {...form.field(name)} />;
  const COUNTERS = {
    guests: () => number('adults', w.calendarWords.guests, 1),
    roomsCount: () => number('quantity', w.calendarWords.roomsCount, 1),
    passengers: () => number('adults', w.calendarWords.passengers, 1),
    rides: () => number('quantity', w.calendarWords.rides, 1),
    adults: () => number('adults', w.calendarWords.adults, 1),
    children: () => number('children', w.calendarWords.children, 0),
  };
  const taken = error?.code === 'BOOKING_UNAVAILABLE';
  const siteOnly = ['BOOKING_NOT_ALLOWED', 'VALIDATION_FAILED'].includes(error?.code); // the site refuses hidden services and past days; the office may book them

  return (
    <form className={s.new} onSubmit={form.submit(send, fill(w.bookings.statusSaved, { status: w.status[value.status] }))}>
      <div>
        <div className={s.group}>
          <h2>{w.bookings.what}</h2>
          <Row>
            <Field label={nightly ? w.bookings.checkIn : w.bookings.day} type="date" required {...form.field('startDate')} />
            {nightly && <Field label={w.bookings.checkOut} type="date" required min={value.startDate ? addDays(value.startDate, 1) : undefined} {...form.field('endDate')} />}
            {item.timeSlots.length > 0 && (
              <Field as="select" label={w.bookings.time} {...form.field('timeSlotId')}>
                {item.timeSlots.map((slot) => <option key={slot.id} value={slot.id}>{[formatTime(slot.startTime, lang), t(slot.label)].filter(Boolean).join(' – ')}</option>)}
              </Field>
            )}
          </Row>
          {isRoute(item) && (
            <>
              <Row>
                <Field as="select" label={w.bookings.route} required {...form.field('routeId')}>
                  {item.routes.map((route) => <option key={route.id} value={route.id}>{`${t(route.from)} – ${t(route.to)}`}</option>)}
                </Field>
                <Field label={w.bookings.pickupAddress} maxLength={300} {...form.field('pickupAddress')} />
                <Field label={w.bookings.pickupTime} type="time" {...form.field('pickupTime')} />
              </Row>
              {item.routes.find((route) => route.id === value.routeId)?.roundTripPrice && <FormCheck form={form} name="roundTrip" label={w.bookings.roundTrip} />}
            </>
          )}
          <Row>{counters.map((key) => COUNTERS[key]())}</Row>
        </div>
        <div className={s.group}>
          <h2>{w.bookings.who}</h2>
          <Row>
            <Field label={w.common.name} required minLength={2} maxLength={80} autoComplete="off" {...form.field('customerName')} />
            <Field label={w.bookings.phone} hint={w.bookings.phoneHint} type="tel" dir="ltr" required autoComplete="off" {...form.field('customerPhone')} />
          </Row>
          <FormCheck form={form} name="phoneIsWhatsapp" label={w.bookings.isWhatsapp} />
          <Row>
            <Field label={fill(w.common.optional, { label: w.bookings.email })} type="email" dir="ltr" autoComplete="off" {...form.field('customerEmail')} />
            <Field as="select" label={fill(w.common.optional, { label: w.bookings.nationality })} {...form.field('nationality')}>
              <option value="">{w.common.choose}</option>
              {countryList(lang).map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
            </Field>
          </Row>
          <Field as="textarea" label={fill(w.common.optional, { label: w.bookings.customerNotes })} maxLength={1000} {...form.field('notes')} />
          <Field as="textarea" label={fill(w.common.optional, { label: w.bookings.internalNotes })} hint={w.bookings.internalHint} maxLength={2000} {...form.field('internalNotes')} />
        </div>
      </div>
      <div className={s.sum}>
        <h2>{w.bookings.price}</h2>
        <div aria-live="polite">
          {!choice && <p>{w.bookings.pickFirst}</p>}
          {choice && siteOnly && <p>{w.bookings.priceLater}</p>}
          {choice && error && !siteOnly && !taken && <p className={s.bad}>{fill(w.errors[error.code] ?? w.errors.OTHER, error.details ?? {})}</p>}
          {choice && quote && (!error || taken) && (
            <>
              <PriceLines quote={quote} words={w.pay} lang={lang} />
              {!loading && <p className={taken ? s.bad : s.good}>{taken ? w.bookings.notFree : w.bookings.free}</p>}
            </>
          )}
        </div>
        <Choice legend={w.bookings.startAs} name="status" value={value.status} onChange={(status) => form.put('status', status)} options={[{ value: 'CONFIRMED', label: w.bookings.startConfirmed }, { value: 'PENDING', label: w.bookings.startPending }]} />
        <button className="button" disabled={form.busy}>{form.busy ? w.common.saving : w.bookings.create}</button>
      </div>
    </form>
  );
}
