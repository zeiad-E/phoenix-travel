/**
 * The languages the site speaks. Safe to import anywhere (server, browser, proxy).
 * Every URL starts with one of these: /en/services, /ar/services.
 */
export const locales = ['en', 'ar'];

/** Used when the browser asks for a language we don't have: most visitors come from abroad. */
export const defaultLocale = 'en';

/** Name of the cookie that remembers the visitor's last language choice. */
export const LOCALE_COOKIE = 'lang';

export const hasLocale = (value) => locales.includes(value);
export const dirOf = (locale) => (locale === 'ar' ? 'rtl' : 'ltr');
export const otherLocale = (locale) => (locale === 'ar' ? 'en' : 'ar');

/** Builds a link inside the current language: localePath('ar', '/services') → '/ar/services'. */
export const localePath = (locale, path = '/') => `/${locale}${path === '/' ? '' : path}`;
