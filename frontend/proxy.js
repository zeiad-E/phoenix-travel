import { NextResponse } from 'next/server';
import { LOCALE_COOKIE, defaultLocale, hasLocale } from './i18n/config.js';

/**
 * Runs before every page. A URL without a language (/ or /services) goes to the same page in the
 * visitor's language: the cookie set by the language switch, then the browser's list, then English.
 */
export function proxy(request) {
  const { pathname } = request.nextUrl;
  if (hasLocale(pathname.split('/')[1])) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = `/${pickLocale(request)}${pathname === '/' ? '' : pathname}`;
  return NextResponse.redirect(url);
}

function pickLocale(request) {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  if (hasLocale(saved)) return saved;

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
  matcher: ['/((?!_next|api|uploads|.*\\..*).*)'],
};
