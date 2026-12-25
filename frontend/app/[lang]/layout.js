import { notFound } from 'next/navigation';
import { Alexandria, Bree_Serif, Rakkas } from 'next/font/google';
import { dirOf, hasLocale, locales } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import '../globals.css';

/**
 * The root layout of every page, in both languages. It sits inside app/[lang]/, so the server sends
 * <html lang="ar" dir="rtl"> already set and the page never flips after it loads.
 */

// Text in both languages. The two display faces are for headings only.
const alexandria = Alexandria({ subsets: ['latin', 'arabic'], variable: '--font-text' });
const bree = Bree_Serif({ subsets: ['latin'], weight: '400', variable: '--font-bree', preload: false });
const rakkas = Rakkas({ subsets: ['arabic'], weight: '400', variable: '--font-rakkas', preload: false });

export const generateStaticParams = () => locales.map((lang) => ({ lang }));

export const viewport = { viewportFit: 'cover', themeColor: '#3b2363' };

export async function generateMetadata() {
  return {
    metadataBase: new URL(process.env.FRONTEND_ORIGIN || 'http://localhost:3000'),
    icons: { icon: '/brand/phoenix-180.png', apple: '/brand/phoenix-180.png' },
  };
}

export default async function RootLayout({ children, params }) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { common } = await getDictionary(lang);

  return (
    <html lang={lang} dir={dirOf(lang)} data-scroll-behavior="smooth" className={`${alexandria.variable} ${bree.variable} ${rakkas.variable}`}>
      <body>
        <a href="#main" className="skip">{common.skip}</a>
        {children}
      </body>
    </html>
  );
}
