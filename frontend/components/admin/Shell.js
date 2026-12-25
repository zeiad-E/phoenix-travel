'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { LOCALE_COOKIE, localePath, otherLocale } from '@/i18n/config';
import { fill } from '@/lib/format';
import { adminApi } from '@/lib/admin/api';
import AdminProvider, { useAdmin } from './AdminContext';
import { Dialog } from './kit';
import { Icon } from './icons';
import kit from './kit.module.css';
import s from './Shell.module.css';

const PAGES = ['overview', 'bookings', 'calendar', 'items', 'categories', 'hotels', 'media', 'reviews', 'reports', 'settings', 'admins'];
const ON_PHONE = ['overview', 'bookings', 'calendar', 'items'];

const Counters = createContext(null);
/** How many bookings and reviews are waiting, and what starts soon. null until the first answer. */
export const useCounters = () => useContext(Counters);

export default function Shell({ children, ...rest }) {
  return (
    <div className={kit.admin}>
      <AdminProvider {...rest}>
        <Frame>{children}</Frame>
      </AdminProvider>
    </div>
  );
}

function Frame({ children }) {
  const { w, lang, to, ask, dirtyRef } = useAdmin();
  const router = useRouter();
  const path = usePathname();
  const page = path.split('/')[3] || 'overview';
  const [counters, setCounters] = useState(null);
  const [moreAt, setMoreAt] = useState(null);

  // Read again on every screen, after every change, and once a minute while someone is looking.
  useEffect(() => {
    const read = () => document.visibilityState === 'visible' && adminApi('/dashboard/counters').then(setCounters, () => {});
    read();
    const timer = setInterval(read, 60000);
    window.addEventListener('admin:changed', read);
    return () => {
      clearInterval(timer);
      window.removeEventListener('admin:changed', read);
    };
  }, [path]);

  const waiting = { bookings: counters?.pendingBookings, reviews: counters?.pendingReviews };
  const badge = (key) => waiting[key] > 0 && <b className={kit.count} aria-label={fill(w.nav.waiting, { n: waiting[key] })}>{waiting[key]}</b>;
  const link = (key) => (
    <Link key={key} href={to(key === 'overview' ? '' : `/${key}`)} aria-current={key === page ? 'page' : undefined}>
      <Icon name={key} />
      <span>{w.nav[key]}</span>
      {badge(key)}
    </Link>
  );

  const switchLanguage = (e) => {
    e.preventDefault();
    const other = otherLocale(lang);
    document.cookie = `${LOCALE_COOKIE}=${other}; path=/; max-age=31536000; samesite=lax`;
    window.location.assign(window.location.href.replace(`/${lang}/`, `/${other}/`)); // a full load: <html lang dir> changes
  };
  const signOut = async () => {
    await adminApi('/auth/logout', { method: 'POST' }).catch(() => {});
    window.location.replace(to('/login'));
  };
  const others = (
    <div className={s.links}>
      <a href={localePath(lang)} target="_blank" rel="noreferrer"><Icon name="site" /><span>{w.nav.site}</span></a>
      <a href={to('').replace(`/${lang}/`, `/${otherLocale(lang)}/`)} lang={otherLocale(lang)} title={w.nav.languageHint} onClick={switchLanguage}><Icon name="language" /><span>{w.nav.language}</span></a>
      <button type="button" onClick={signOut}><Icon name="logout" flip /><span>{w.nav.logout}</span></button>
    </div>
  );

  // A link away from a form with changes asks first.
  const guard = async (e) => {
    const target = e.target.closest?.('a[href]');
    if (!dirtyRef.current || !target || target.target === '_blank' || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (await ask({ title: w.common.leave, text: w.common.leaveText, action: w.common.leaveYes })) router.push(target.pathname + target.search);
  };

  return (
    <div className={s.shell} onClickCapture={guard}>
      <div className={s.side}>
        <Link className={s.brand} href={to('')}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a small ready-made file */}
          <img src="/brand/phoenix-180.png" alt="" width="180" height="180" />
          <span dir="ltr">Phoenix Travel</span>
        </Link>
        <nav className={s.links} aria-label={w.nav.label}>{PAGES.map(link)}</nav>
        {others}
      </div>
      <main id="main" className={s.main}><Counters value={counters}>{children}</Counters></main>
      <nav className={s.bottom} aria-label={w.nav.label}>
        {ON_PHONE.map(link)}
        <button type="button" aria-expanded={moreAt === path} onClick={() => setMoreAt(path)}><Icon name="more" /><span>{w.nav.more}</span>{badge('reviews')}</button>
      </nav>
      {moreAt === path && (
        <Dialog title={w.nav.more} side onClose={() => setMoreAt(null)}>
          <nav className={`${s.links} ${s.more}`} aria-label={w.nav.more}>{PAGES.filter((key) => !ON_PHONE.includes(key)).map(link)}</nav>
          <div className={s.more}>{others}</div>
        </Dialog>
      )}
    </div>
  );
}
