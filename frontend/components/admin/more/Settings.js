'use client';

import { useState } from 'react';
import Field from '@/components/ui/Field';
import { adminApi } from '@/lib/admin/api';
import { toNumber, useApi, useForm } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Chip, Loaded, MapPin, MissingText, PageHead, readPin, Row, SaveBar, Section, TwoLang, writePin } from '../kit';
import s from './more.module.css';

const SOCIAL = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube']];

export default function Settings() {
  const { w } = useAdmin();
  const answer = useApi('/settings');
  return (
    <>
      <PageHead title={w.settings.title} text={w.common.siteDelay} />
      <Loaded from={answer}>{({ settings }) => <Editor settings={settings} />}</Loaded>
    </>
  );
}

function Editor({ settings }) {
  const { w } = useAdmin();
  // 'contact.phone' in the API is contact → phone in the form, so problems land on their fields.
  const [start] = useState(() => ({
    brand: { name: settings['brand.name'] },
    contact: Object.fromEntries(['phone', 'whatsapp', 'email', 'address', 'hours'].map((key) => [key, settings[`contact.${key}`]])),
    pin: writePin(settings['contact.map']),
    social: settings.social,
    booking: { holdHours: settings['booking.holdHours'] },
  }));
  const form = useForm(start);

  const send = async ({ brand, contact, pin, social, booking }) => {
    await adminApi('/settings', {
      method: 'PUT',
      body: {
        'brand.name': brand.name,
        ...Object.fromEntries(Object.entries(contact).map(([key, value]) => [`contact.${key}`, value])),
        'contact.map': readPin(pin),
        social: Object.fromEntries(SOCIAL.map(([key]) => [key, (social[key] ?? '').trim()])),
        'booking.holdHours': toNumber(booking.holdHours),
      },
    });
  };

  return (
    <form onSubmit={form.submit(send)}>
      <MissingText form={form} fields={[['brand.name', w.settings.brand], ['contact.address', w.settings.address], ['contact.hours', w.settings.hours]]} />
      <Section title={w.settings.contact}>
        <Field label={w.settings.whatsapp} hint={`${w.settings.whatsappHint} ${w.settings.numberHint}`} type="tel" dir="ltr" required {...form.field('contact.whatsapp')} />
        <Row>
          <Field label={w.settings.phone} hint={w.settings.numberHint} type="tel" dir="ltr" {...form.field('contact.phone')} />
          <Field label={w.settings.email} type="email" dir="ltr" {...form.field('contact.email')} />
        </Row>
        <TwoLang form={form} name="contact.hours" label={w.settings.hours} maxLength={300} />
        <TwoLang form={form} name="contact.address" label={w.settings.address} maxLength={300} />
        <MapPin form={form} />
      </Section>
      <Section title={w.settings.social} text={w.settings.socialHint}>
        {SOCIAL.map(([key, name]) => <Field key={key} label={name} type="url" dir="ltr" placeholder="https://" {...form.field(`social.${key}`)} />)}
      </Section>
      <Section title={w.settings.company}>
        <TwoLang form={form} name="brand.name" label={w.settings.brand} maxLength={300} />
      </Section>
      <Section title={w.settings.booking}>
        <Field label={w.settings.holdHours} hint={w.settings.holdHint} type="number" min="1" max="168" required {...form.field('booking.holdHours')} />
      </Section>
      <Section title={w.settings.payments} text={w.settings.paymentsNote}>
        <ul className={s.pay}>
          <li>{w.settings.cash}<Chip tone="good">{w.settings.on}</Chip></li>
          <li>{w.bookings.PAYMOB}<Chip>{w.settings.notReady}</Chip></li>
          <li>{w.bookings.FAWRY}<Chip>{w.settings.notReady}</Chip></li>
        </ul>
      </Section>
      <SaveBar form={form} />
    </form>
  );
}
