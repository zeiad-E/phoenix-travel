'use client';

import { useRef } from 'react';
import { WhatsAppIcon } from '@/components/site/icons';
import { formatPrice, whatsappLink } from '@/lib/format';
import { Bar } from './BookingPanel';
import s from './BookingPanel.module.css';

/** For what is agreed on in a chat: yacht trips, and whatever the dashboard has switched to WhatsApp. */
export default function WhatsAppPanel({ item, words, phone, lang }) {
  const panel = useRef(null);
  const { booking, catalog, units } = words;
  const price = item.details.indicativePrice || (item.fromPrice ? <>{catalog.from} <b>{formatPrice(item.fromPrice, lang)}</b> {units[item.priceUnit]}</> : catalog.onRequest);
  return (
    <>
      <section ref={panel} id="book" className={s.panel} aria-labelledby="book-title">
        <h2 id="book-title">{booking.whatsappTitle}</h2>
        <p>{price}</p>
        <p>{booking.whatsappText}</p>
        {phone && (
          <a className="button" data-kind="whatsapp" href={whatsappLink(phone, item.whatsappMessage)} target="_blank" rel="noreferrer">
            <WhatsAppIcon />
            {booking.whatsappCta}
          </a>
        )}
      </section>
      <Bar panel={panel} label={booking.bar} text={price} />
    </>
  );
}
