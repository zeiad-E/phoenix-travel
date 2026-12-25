'use client';

import { usePathname } from 'next/navigation';
import { LOCALE_COOKIE, dirOf, otherLocale } from '@/i18n/config';

/** The same page in the other language, written as a word. The choice is remembered for a year. */
export default function LanguageSwitch({ lang, label, hint }) {
  const other = otherLocale(lang);
  const path = usePathname().replace(/^\/[^/]+/, `/${other}`);
  const remember = () => {
    document.cookie = `${LOCALE_COOKIE}=${other}; path=/; max-age=31536000; samesite=lax`;
  };
  // a full page load on purpose: <html lang dir> and the fonts change with the language
  return <a href={path} lang={other} dir={dirOf(other)} hrefLang={other} title={hint} onClick={remember}>{label}</a>;
}
