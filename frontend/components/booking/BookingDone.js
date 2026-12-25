'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { WhatsAppIcon } from '@/components/site/icons';
import { localePath } from '@/i18n/config';
import { fill, formatMoment, whatsappLink } from '@/lib/format';
import s from './BookingDone.module.css';

const never = () => () => {};

export default function BookingDone({ reference, words, phone, lang }) {
  const saved = useSyncExternalStore(never, () => sessionStorage.getItem(reference), () => null);
  const booking = saved && JSON.parse(saved);
  const chat = booking?.whatsappUrl ?? (phone && whatsappLink(phone, reference));
  return (
    <div className={s.done}>
      {booking && <h2>{words.title}</h2>}
      <p>{words.reference}</p>
      <p className={s.number} dir="ltr">{reference}</p>
      {booking && <p className={s.item}>{booking.item}</p>}
      <p>{booking ? <Text text={fill(words.text, { time: formatMoment(booking.holdExpiresAt, lang) })} phone={booking.phone} /> : words.textPlain}</p>
      <div className={s.actions}>
        {chat && (
          <a className="button" data-kind="whatsapp" href={chat} target="_blank" rel="noreferrer">
            <WhatsAppIcon />
            {words.whatsapp}
          </a>
        )}
        <Link className="button" data-kind="quiet" href={localePath(lang, '/services')}>{words.more}</Link>
      </div>
    </div>
  );
}

/** The number stays in its own direction inside an Arabic sentence. */
function Text({ text, phone }) {
  const [before, after] = text.split('{phone}');
  return <>{before}<bdi dir="ltr">{phone}</bdi>{after}</>;
}
