import PageHead from '@/components/site/PageHead';
import Sheet from '@/components/site/Sheet';
import { SOCIAL_NAMES } from '@/components/site/Footer';
import { ClockIcon, MailIcon, PhoneIcon, PinIcon, SocialIcon, WhatsAppIcon } from '@/components/site/icons';
import { getDictionary } from '@/i18n/dictionaries';
import { apiServer } from '@/lib/api/server';
import { whatsappLink } from '@/lib/format';
import { pageMeta } from '@/lib/seo';
import s from './contact.module.css';

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { contact } = await getDictionary(lang);
  return pageMeta({ lang, path: '/contact', title: contact.title, description: contact.description });
}

/** What the dashboard's settings hold. Whatever is still empty there is left out here. */
export default async function ContactPage({ params }) {
  const { lang } = await params;
  const [words, { contact, social }] = await Promise.all([getDictionary(lang), apiServer('/settings/public', { lang, required: true })]);
  const w = words.contact;
  const { map } = contact;
  const box = map && [map.lng - 0.03, map.lat - 0.018, map.lng + 0.03, map.lat + 0.018].join(',');

  return (
    <>
      <PageHead lang={lang} words={words} title={w.title} text={w.text}>
        {contact.whatsapp && (
          <a className="button" data-kind="whatsapp" href={whatsappLink(contact.whatsapp, words.common.whatsappHello)} target="_blank" rel="noreferrer">
            <WhatsAppIcon />
            {w.whatsapp}
          </a>
        )}
      </PageHead>
      <Sheet seed={43} className={s.layout}>
        <dl className={s.ways}>
          {contact.phone && <Way icon={<PhoneIcon />} name={w.phone}><a href={`tel:${contact.phone}`} dir="ltr">{contact.phone}</a></Way>}
          {contact.email && <Way icon={<MailIcon />} name={w.email}><a href={`mailto:${contact.email}`} dir="ltr">{contact.email}</a></Way>}
          {contact.address && <Way icon={<PinIcon />} name={w.address}>{contact.address}</Way>}
          {contact.hours && <Way icon={<ClockIcon />} name={w.hours}>{contact.hours}</Way>}
          {Object.keys(social).length > 0 && (
            <div>
              <dt>{w.social}</dt>
              <dd className={s.social}>
                {Object.entries(social).map(([name, url]) => (
                  <a key={name} href={url} target="_blank" rel="noreferrer"><SocialIcon name={name} />{SOCIAL_NAMES[name]}</a>
                ))}
              </dd>
            </div>
          )}
        </dl>
        {map && (
          <div className={s.map}>
            <iframe title={w.map} loading="lazy" src={`https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(box)}&layer=mapnik&marker=${map.lat}%2C${map.lng}`} />
            <a href={`https://www.google.com/maps/search/?api=1&query=${map.lat},${map.lng}`} target="_blank" rel="noreferrer">{w.openMap}</a>
          </div>
        )}
      </Sheet>
    </>
  );
}

const Way = ({ icon, name, children }) => (
  <div>
    <dt>{icon}{name}</dt>
    <dd>{children}</dd>
  </div>
);
