import { NextResponse } from 'next/server';
import { LOCALE_COOKIE, defaultLocale, hasLocale } from './i18n/config.js';

/** The dashboard's secret address, /ar/<ADMIN_PATH>. Without it the dashboard cannot be opened at all. */
const ADMIN_PATH = process.env.ADMIN_PATH;

/**
 * Runs before every page. A URL without a language (/ or /services) goes to the same page in the
 * visitor's language: the cookie set by the language switch, then the browser's list, then English.
 * The dashboard's pages are in app/[lang]/admin, but only its secret address leads there.
 */
export function proxy(request) {
  const url = request.nextUrl.clone();
  const [, first, second, ...rest] = url.pathname.split('/');

  if (hasLocale(first)) {
    if (ADMIN_PATH && second === ADMIN_PATH) url.pathname = ['', first, 'admin', ...rest].join('/');
    else if (second === 'admin') url.pathname = `/${first}/404`; // no such page
    else return NextResponse.next();
    return NextResponse.rewrite(url);
  }

  const lang = ADMIN_PATH && first === ADMIN_PATH ? (savedLocale(request) ?? 'ar') : pickLocale(request);
  url.pathname = `/${lang}${url.pathname === '/' ? '' : url.pathname}`;
  return NextResponse.redirect(url);
}

function savedLocale(request) {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  return hasLocale(saved) ? saved : undefined;
}

function pickLocale(request) {
  const saved = savedLocale(request);
  if (saved) return saved;

  // "ar-EG,ar;q=0.9,en;q=0.8" → the known language with the highest q
  const ranked = (request.headers.get('accept-language') ?? '')
    .split(',')
    .map((part) => {
      const [tag, q] = part.trim().split(';q=');
      return { code: tag.slice(0, 2).toLowerCase(), q: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  return ranked.find((entry) => hasLocale(entry.code))?.code ?? defaultLocale;
}

export const config = {
  // Pages only: not Next's own files, the API, uploads, or anything with a file extension.
  // And everything under /admin, whatever it ends with, so that address never leads anywhere.
  matcher: ['/((?!_next|api|uploads|.*\\..*).*)', '/:lang/admin/:path*'],
};
