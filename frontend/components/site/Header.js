'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { localePath } from '@/i18n/config';
import { fill, whatsappLink } from '@/lib/format';
import LanguageSwitch from './LanguageSwitch';
import { CrossIcon, WhatsAppIcon } from './icons';
import s from './Header.module.css';

/** Clear over the sea of the home page, white paper everywhere else. */
export default function Header({ lang, nav, common, phone }) {
  const path = usePathname();
  const home = path === localePath(lang);
  const [past, setPast] = useState(false);
  const [openAt, setOpenAt] = useState(null);
  const open = openAt === path; // so a click on a link closes the menu

  useEffect(() => {
    const cover = home && document.querySelector('[data-cover]');
    if (!cover) return;
    const watch = new IntersectionObserver(([entry]) => setPast(!entry.isIntersecting), { rootMargin: '-72% 0px 0px' });
    watch.observe(cover);
    return () => watch.disconnect();
  }, [home]);

  const links = [
    ['/services', nav.services],
    ['/services/apartments', nav.stay],
    ['/reviews', nav.reviews],
    ['/about', nav.about],
    ['/contact', nav.contact],
  ].map(([href, name]) => {
    const to = localePath(lang, href);
    return <Link key={href} href={to} aria-current={path === to ? 'page' : undefined}>{name}</Link>;
  });

  // The chat opens with the page the visitor is on already in the message.
  const nameThePage = (e) => {
    if (!home) e.currentTarget.href = whatsappLink(phone, fill(common.whatsappPage, { page: document.title.split(' | ')[0] }));
  };

  return (
    <header className={s.header} data-solid={!home || past || open || undefined} onKeyDown={(e) => e.key === 'Escape' && setOpenAt(null)}>
      <Link className={s.brand} href={localePath(lang)} aria-label={nav.home}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small ready-made file */}
        <img src="/brand/phoenix-180.png" alt="" width="180" height="180" />
        <span dir="ltr">Phoenix <b>Travel</b></span>
      </Link>
      <nav aria-label={nav.label} className={s.nav}>{links}</nav>
      <div className={s.tools}>
        <LanguageSwitch lang={lang} label={common.language} hint={common.languageHint} />
        {phone && (
          <a className={`button ${s.chat}`} data-kind="whatsapp" href={whatsappLink(phone, common.whatsappHello)} onClick={nameThePage} target="_blank" rel="noreferrer">
            <WhatsAppIcon />
            <span>{common.whatsapp}</span>
          </a>
        )}
        <button type="button" className={s.toggle} aria-expanded={open} aria-controls="menu" aria-label={open ? nav.close : nav.menu} onClick={() => setOpenAt(open ? null : path)}>
          {open ? <CrossIcon /> : <MenuIcon />}
        </button>
      </div>
      <nav id="menu" aria-label={nav.label} className={s.menu} hidden={!open}>{links}</nav>
    </header>
  );
}

const MenuIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d="M3 7h18M3 12.5h18M3 18h12" />
  </svg>
);
