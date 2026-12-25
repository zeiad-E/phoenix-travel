'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import Photo from '@/components/site/Photo';
import { WhatsAppIcon } from '@/components/site/icons';
import Field, { Check, Choice, Trap } from '@/components/ui/Field';
import { localePath } from '@/i18n/config';
import { api } from '@/lib/api/client';
import { errorText, isRoute, selectionFrom, toBody } from '@/lib/booking';
import { fill, formatDate, formatPrice, formatTime, whatsappLink } from '@/lib/format';
import { useQuote } from '@/lib/useQuote';
import PriceLines from './PriceLines';
import s from './BookingForm.module.css';

const PHONE = /^\+[1-9]\d{7,14}$/;
const EMAIL = /^\S+@\S+\.\S{2,}$/;
// the names the API uses → ours
const FIELDS = { customerName: 'name', customerPhone: 'phone', customerEmail: 'email', nationality: 'nationality', pickupAddress: 'pickup', pickupTime: 'pickupTime', notes: 'notes', acceptTerms: 'terms' };

/** +20 and 0111… → +20111…: most people write the 0 they dial at home. */
const fullPhone = (dial, number) => (/^\s*(\+|00)/.test(number) ? `+${number.replace(/\D/g, '').replace(/^00/, '')}` : `+${dial}${number.replace(/\D/g, '').replace(/^0+/, '')}`);

export default function BookingForm({ item, words, whatsappAbout, back, countries, phone, methods, lang }) {
  const w = words.form;
  const form = useRef(null);
  const router = useRouter();
  const params = useSearchParams();
  const choice = selectionFrom(params, item);
  const body = toBody(item, choice);
  const { quote, error: quoteError, loading } = useQuote(body);
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState(null);
  const [sending, setSending] = useState(false);
  const [method, setMethod] = useState('CASH');

  const query = params.toString();
  const change = `${back}${query && `?${query}`}#book`;
  if (!body) {
    return (
      <div className={s.missing}>
        <p>{w.missing}</p>
        <Link className="button" href={change}>{w.missingCta}</Link>
      </div>
    );
  }

  function refuse(found) {
    setErrors(found);
    // the first field with a problem, in the order of the page
    const first = [...form.current.elements].find((el) => found[el.name]);
    first?.focus();
  }

  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const customerPhone = fullPhone(data.dial, data.phone);
    const found = {
      ...(data.name.trim().length < 2 && { name: w.needName }),
      ...(!data.dial && !/^\s*(\+|00)/.test(data.phone) && { dial: w.needDial }),
      ...(!data.phone.trim() ? { phone: w.needPhone } : !PHONE.test(customerPhone) && { phone: w.badPhone }),
      ...(data.email.trim() && !EMAIL.test(data.email.trim()) && { email: w.badEmail }),
      ...(!data.terms && { terms: w.needTerms }),
    };
    if (Object.keys(found).length > 0) return refuse(found);

    setErrors({});
    setProblem(null);
    setSending(true);
    try {
      const { booking, payment } = await api(`/bookings?lang=${lang}`, {
        body: {
          ...body,
          customerName: data.name.trim(),
          customerPhone,
          phoneIsWhatsapp: data.isWhatsapp === 'on',
          customerEmail: data.email.trim(),
          nationality: data.nationality || null,
          notes: data.notes.trim() || null,
          ...(isRoute(item) && { pickupAddress: data.pickup.trim() || null, pickupTime: data.pickupTime || null }),
          paymentMethod: method,
          acceptTerms: true,
          website: data.website,
        },
      });
      if (!booking.reference) throw new Error('not saved');
      // for the next page only, in this tab only
      sessionStorage.setItem(booking.reference, JSON.stringify({ ...booking, phone: customerPhone, item: item.name, payment }));
      if (payment.type === 'redirect') window.location.assign(payment.url);
      else router.push(localePath(lang, `/booking/${booking.reference}`));
    } catch (error) {
      setSending(false);
      setProblem(error);
      if (error.code === 'VALIDATION_FAILED') {
        const texts = { name: w.needName, phone: w.badPhone, email: w.badEmail, terms: w.needTerms };
        const named = (error.details ?? []).map(({ path }) => FIELDS[path.split('.').at(-1)]).filter(Boolean);
        refuse(Object.fromEntries(named.map((name) => [name, texts[name] ?? words.errors.VALIDATION_FAILED])));
      }
    }
  }

  const trouble = problem ?? quoteError;
  const route = item.routes.find((entry) => entry.id === choice.routeId);
  const slot = item.timeSlots.find((entry) => entry.id === choice.timeSlotId);

  return (
    <div className={s.layout}>
      <aside className={s.summary} aria-labelledby="summary">
        <h2 id="summary">{w.summary}</h2>
        {item.media[0]?.kind === 'IMAGE' && <div className={s.photo}><Photo media={item.media[0]} sizes="(max-width: 900px) 92vw, 26rem" /></div>}
        <h3>{item.name}</h3>
        <ul>
          <li>
            {formatDate(choice.startDate, lang)}
            {choice.endDate && ` ${lang === 'ar' ? 'لحد' : 'to'} ${formatDate(choice.endDate, lang)}`}
          </li>
          {slot && <li>{formatTime(slot.startTime, lang)}</li>}
          {isRoute(item) && route && <li>{`${route.from} ${lang === 'ar' ? '←' : '→'} ${route.to}`}</li>}
        </ul>
        {quote && !quoteError && <div data-loading={loading || undefined}><PriceLines quote={quote} words={words} lang={lang} /></div>}
        {!quote && loading && <p>{words.checking}</p>}
        <Link href={change}>{w.change}</Link>
        {item.policy && <p className={s.policy}>{item.policy}</p>}
      </aside>

      <form ref={form} className={s.form} onSubmit={submit} noValidate>
        <Field label={w.name} name="name" autoComplete="name" maxLength={80} required error={errors.name} />
        <div className={s.phone}>
          <Field as="select" label={w.country} name="dial" defaultValue={lang === 'ar' ? '20' : ''} autoComplete="tel-country-code" error={errors.dial}>
            <option value="" disabled>{w.choose}</option>
            {countries.map((c) => <option key={c.code} value={c.dial}>{`${c.name} +${c.dial}`}</option>)}
          </Field>
          <Field label={w.phone} hint={w.phoneHint} name="phone" type="tel" inputMode="tel" dir="ltr" autoComplete="tel-national" maxLength={20} required error={errors.phone} />
        </div>
        <Check label={w.isWhatsapp} name="isWhatsapp" defaultChecked />
        <Field label={w.email} name="email" type="email" dir="ltr" autoComplete="email" maxLength={200} error={errors.email} />
        <Field as="select" label={w.nationality} name="nationality" defaultValue="">
          <option value="">{w.choose}</option>
          {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </Field>
        {isRoute(item) && (
          <div className={s.pickup}>
            <Field label={w.pickup} hint={w.pickupHint} name="pickup" maxLength={300} autoComplete="off" error={errors.pickup} />
            <Field label={w.pickupTime} name="pickupTime" type="time" error={errors.pickupTime} />
          </div>
        )}
        <Field as="textarea" label={w.notes} name="notes" rows={3} maxLength={1000} error={errors.notes} />
        <Trap />
        {methods.length > 1 ? (
          <Choice legend={w.payTitle} name="method" value={method} onChange={setMethod} options={methods.map((value) => ({ value, label: value === 'CASH' ? w.cash : w.online }))} />
        ) : (
          <p><b>{w.payTitle}:</b> {w.cash}</p>
        )}
        <Check
          name="terms"
          error={errors.terms}
          label={<Terms text={w.terms} link={<Link href={localePath(lang, '/terms')} target="_blank">{w.termsLink}</Link>} />}
        />

        <div role="alert" className={s.trouble}>
          {trouble && (
            <>
              <p>{errorText(trouble, words)}</p>
              {trouble.code === 'BOOKING_UNAVAILABLE' && <Link href={change}>{w.missingCta}</Link>}
              {phone && trouble.code !== 'VALIDATION_FAILED' && (
                <a href={whatsappLink(phone, fill(whatsappAbout, { name: item.name }))} target="_blank" rel="noreferrer"><WhatsAppIcon />{w.whatsapp}</a>
              )}
            </>
          )}
        </div>
        <button className="button" disabled={sending || loading || Boolean(quoteError)}>
          {sending ? w.sending : quote && !quoteError ? `${w.submit} · ${formatPrice(quote.total, lang)}` : w.submit}
        </button>
        <p className={s.note}>{words.payNote}</p>
      </form>
    </div>
  );
}

function Terms({ text, link }) {
  const [before, after] = text.split('{link}');
  return <>{before}{link}{after}</>;
}
