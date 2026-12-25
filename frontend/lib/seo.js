import { localePath, locales } from '@/i18n/config';

/** Title, description, canonical, the same page in the other language, and the preview shown on WhatsApp and Facebook. */
export function pageMeta({ lang, path = '/', title, description, image, index = true }) {
  const brand = lang === 'ar' ? 'فونكس ترافل' : 'Phoenix Travel';
  const full = title.includes(brand) ? title : `${title} | ${brand}`;
  return {
    title: full,
    description,
    alternates: {
      canonical: localePath(lang, path),
      languages: { ...Object.fromEntries(locales.map((l) => [l, localePath(l, path)])), 'x-default': localePath('en', path) },
    },
    openGraph: {
      title: full,
      description,
      url: localePath(lang, path),
      siteName: 'Phoenix Travel',
      locale: lang === 'ar' ? 'ar_EG' : 'en_US',
      images: [image ? { url: image.src, width: image.width, height: image.height } : { url: '/voyage/og.jpg', width: 1200, height: 630 }],
    },
    ...(!index && { robots: { index: false } }),
  };
}

/** An address search engines can use: always with the site's own domain. */
export const absolute = (path) => new URL(path, process.env.FRONTEND_ORIGIN || 'http://localhost:3000').href;
