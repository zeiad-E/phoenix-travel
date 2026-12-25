import { connection } from 'next/server';
import { absolute } from '@/lib/seo';

/** The dashboard is not named here on purpose: this file is public. */
export default async function robots() {
  await connection(); // the site's address is only known when it runs
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' }, sitemap: absolute('/sitemap.xml') };
}
