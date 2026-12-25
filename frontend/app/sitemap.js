import { connection } from 'next/server';
import { localePath, locales } from '@/i18n/config';
import { apiServer } from '@/lib/api/server';
import { absolute } from '@/lib/seo';

/** Every page in both languages. Services, items and hotels come from the API, so new ones add themselves. */
export default async function sitemap() {
  await connection();
  const { data } = await apiServer('/categories', { lang: 'en', required: true });
  const lists = await Promise.all(
    data.map(async ({ slug, bookingMode }) => {
      const [page, hotels] = await Promise.all([
        apiServer(`/categories/${slug}?pageSize=100`, { lang: 'en' }),
        bookingMode === 'STOCK' ? apiServer('/hotels', { lang: 'en' }) : null,
      ]);
      return [...(hotels?.data ?? []), ...(page?.items.data ?? [])].map((entry) => `/services/${slug}/${entry.slug}`);
    }),
  );
  const paths = ['/', '/services', ...data.map(({ slug }) => `/services/${slug}`), ...lists.flat(), '/reviews', '/about', '/contact', '/terms', '/privacy'];
  return paths.flatMap((path) => {
    const languages = Object.fromEntries(locales.map((lang) => [lang, absolute(localePath(lang, path))]));
    return locales.map((lang) => ({ url: languages[lang], alternates: { languages } }));
  });
}
