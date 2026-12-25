import { useState } from 'react';
import PriceLines from '@/components/booking/PriceLines';
import Field, { Check } from '@/components/ui/Field';
import { PhoneIcon, WhatsAppIcon } from '@/components/site/icons';
import { fill, formatMoment, formatTime, plural } from '@/lib/format';
import { adminApi } from '@/lib/admin/api';
import { NEXT_STATUSES, nightsText, peopleText, statusOf, whenOf } from '@/lib/admin/bookings';
import { useAction, useApi } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Chip, Dialog, Loaded } from '../kit';
import s from './bookings.module.css';

const PAYMENT = ['UNPAID', 'PAID', 'REFUNDED', 'FAILED'];
const MORE_HOURS = 24;

/** One booking next to the list or the calendar, and everything that can be done with it. */
export default function BookingDetails({ id, onClose }) {
  const { w } = useAdmin();
  const answer = useApi(`/bookings/${id}`);
  return (
    <Dialog title={w.bookings.reference} side onClose={onClose}>
      <Loaded from={answer}>{({ booking }) => <Booking booking={booking} />}</Loaded>
    </Dialog>
  );
}

function Booking({ booking }) {
  const { w, t, lang, ask } = useAdmin();
  const [run, busy] = useAction();
  const [notes, setNotes] = useState(booking.internalNotes ?? '');
  const { snapshot, price } = booking;
  const status = statusOf(booking);
  const mode = snapshot?.bookingMode;
  const country = booking.nationality && new Intl.DisplayNames(lang, { type: 'region' }).of(booking.nationality);

  const send = (path, options, done) => run(() => adminApi(`/bookings/${booking.id}${path}`, options), done);
  const move = async (to) => {
    if (to === 'CANCELLED') {
      const sure = await ask({ title: fill(w.bookings.sureCancel, booking), text: w.bookings.sureCancelText, action: w.bookings.do.CANCELLED, keep: w.bookings.keep });
      if (!sure) return;
    }
    const tell = to === 'CONFIRMED' && booking.whatsappUrl ? ` ${w.bookings.tellCustomer}` : '';
    send('/status', { body: { status: to } }, fill(w.bookings.statusSaved, { status: w.status[to] }) + tell);
  };

  const facts = [
    [w.bookings.item, t(snapshot?.name ?? booking.item.name)],
    [w.items.hotel, t(snapshot?.hotelName)],
    [w.bookings.dates, [whenOf(booking, w, lang), nightsText(booking, w, lang)].filter(Boolean).join(lang === 'ar' ? '، ' : ', ')],
    [w.bookings.route, snapshot?.route && `${t(snapshot.route.from)} – ${t(snapshot.route.to)}, ${booking.roundTrip ? w.bookings.roundTrip : w.bookings.oneWay}`],
    [w.bookings.pickup, [booking.pickupAddress, booking.pickupTime && formatTime(booking.pickupTime, lang)].filter(Boolean).join(', ')],
    [w.bookings.people, peopleText(booking, w, lang)],
    [w.bookings.quantity, mode !== 'ACTIVITY' && booking.quantity > 1 && plural(w.bookings.units, booking.quantity, lang)],
    [w.bookings.nationality, country],
    [w.bookings.notes, booking.notes],
    [w.bookings.source, booking.source === 'ADMIN' ? fill(w.bookings.ADMIN, { admin: booking.createdBy?.username ?? '' }) : w.bookings.WEBSITE],
    [w.bookings.bookedOn, formatMoment(booking.createdAt, lang)],
    [w.bookings.changedBy, booking.statusChangedBy?.username],
  ].filter(([, value]) => value);

  return (
    <div className={s.details}>
      <div className={s.top}>
        <span dir="ltr">{booking.reference}</span>
        <Chip status={status}>{w.status[status]}</Chip>
      </div>
      <p className={s.name}>{booking.customerName}</p>
      <p><bdi dir="ltr">{booking.customerPhone}</bdi>{booking.customerEmail && <><br /><a href={`mailto:${booking.customerEmail}`}>{booking.customerEmail}</a></>}</p>
      <div className={s.reach}>
        {booking.whatsappUrl && <a className="button" data-kind="whatsapp" href={booking.whatsappUrl} target="_blank" rel="noreferrer"><WhatsAppIcon />{w.bookings.whatsapp}</a>}
        <a className="button" data-kind="quiet" href={`tel:${booking.customerPhone}`}><PhoneIcon />{w.bookings.call}</a>
      </div>

      {NEXT_STATUSES[status] && (
        <div className={s.part}>
          {status === 'PENDING' && booking.holdExpiresAt && <p>{fill(w.bookings.hold, { time: formatMoment(booking.holdExpiresAt, lang) })}</p>}
          <div className={s.reach}>
            {NEXT_STATUSES[status].map((to, i) => (
              <button key={to} type="button" className="button" data-kind={i > 0 ? 'quiet' : undefined} disabled={busy} onClick={() => move(to)}>{w.bookings.do[to]}</button>
            ))}
            {status === 'PENDING' && (
              <button type="button" className="button" data-kind="quiet" disabled={busy} onClick={() => send('/extend-hold', { body: { hours: MORE_HOURS } }, w.bookings.held)}>
                {fill(w.bookings.holdMore, { n: MORE_HOURS })}
              </button>
            )}
          </div>
        </div>
      )}

      <div className={s.part}>
        <dl className={s.facts}>
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd dir="auto">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className={s.part}>
        <h3>{w.bookings.price}</h3>
        <PriceLines quote={price} words={w.pay} lang={lang} />
        <p>{w.bookings.priceNote}</p>
        {Number(booking.depositAmount) > 0 && (
          <Check label={w.bookings.depositReceived} checked={booking.depositReceived} disabled={busy} onChange={(e) => send('', { method: 'PATCH', body: { depositReceived: e.target.checked } })} />
        )}
        <Field as="select" label={`${w.bookings.paymentStatus} (${w.bookings[booking.paymentMethod]})`} value={booking.paymentStatus} disabled={busy} onChange={(e) => send('', { method: 'PATCH', body: { paymentStatus: e.target.value } })}>
          {PAYMENT.map((key) => <option key={key} value={key}>{w.bookings[key]}</option>)}
        </Field>
      </div>

      <div className={s.part}>
        <Field as="textarea" label={w.bookings.internalNotes} hint={w.bookings.internalHint} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
        <button type="button" className="button" data-kind="quiet" disabled={busy || notes === (booking.internalNotes ?? '')} onClick={() => send('', { method: 'PATCH', body: { internalNotes: notes } })}>{w.bookings.saveNotes}</button>
      </div>
    </div>
  );
}
