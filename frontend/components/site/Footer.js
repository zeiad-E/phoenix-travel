import Link from 'next/link';
import { localePath } from '@/i18n/config';
import { whatsappLink } from '@/lib/format';
import Reveal from './Reveal';
import TornEdge from './TornEdge';
import { MailIcon, PhoneIcon, PinIcon, SocialIcon, WhatsAppIcon } from './icons';
import s from './Footer.module.css';

export const SOCIAL_NAMES = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube' };

/** The closing call and the contact details, which come from the dashboard's settings. */
export default function Footer({ lang, words, nav, common, contact, social = {} }) {
  return (
    <Reveal as="footer" className={s.footer}>
      <TornEdge seed={17} />
      <div className="wrap">
        <div className={s.call}>
          <h2 data-reveal>{words.title}</h2>
          <p data-reveal style={{ '--i': 1 }}>{words.text}</p>
          {contact?.whatsapp && (
            <a className="button" data-kind="whatsapp" data-reveal style={{ '--i': 2 }} href={whatsappLink(contact.whatsapp, common.whatsappHello)} target="_blank" rel="noreferrer">
              <WhatsAppIcon />
              {common.whatsapp}
            </a>
          )}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small ready-made file */}
        <img className={s.bird} src="/brand/phoenix.webp" alt="" width="640" height="640" loading="lazy" data-reveal />

        <div className={s.base}>
          <ul>
            {contact?.phone && (
              <li><a href={`tel:${contact.phone}`}><PhoneIcon /><span dir="ltr">{contact.phone}</span></a></li>
            )}
            {contact?.email && (
              <li><a href={`mailto:${contact.email}`}><MailIcon /><span dir="ltr">{contact.email}</span></a></li>
            )}
            {contact?.address && <li><Link href={localePath(lang, '/contact')}><PinIcon />{contact.address}</Link></li>}
            {Object.entries(social).map(([name, url]) => (
              <li key={name}><a href={url} target="_blank" rel="noreferrer" aria-label={SOCIAL_NAMES[name]}><SocialIcon name={name} /></a></li>
            ))}
          </ul>
          <nav aria-label={nav.more}>
            {[['/services', 'services'], ['/reviews', 'reviews'], ['/about', 'about'], ['/contact', 'contact'], ['/#where', 'where'], ['/terms', 'terms'], ['/privacy', 'privacy']].map(([href, key]) => (
              <Link key={key} href={localePath(lang, href).replace('/#', '#')}>{nav[key]}</Link>
            ))}
          </nav>
          <p>© {new Date().getFullYear()} <Link href={localePath(lang)}>{words.rights}</Link></p>
        </div>
      </div>
    </Reveal>
  );
}
