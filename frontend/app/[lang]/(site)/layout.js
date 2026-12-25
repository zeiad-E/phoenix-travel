import { connection } from 'next/server';
import Footer from '@/components/site/Footer';
import Header from '@/components/site/Header';
import { getDictionary } from '@/i18n/dictionaries';
import { apiServer } from '@/lib/api/server';

/**
 * The public site's frame: header, page, footer. Pages are made when they are asked for, from answers
 * of the API that are kept for a while (apiServer), so the site can be built without the API running.
 */
export default async function SiteLayout({ children, params }) {
  await connection();
  const { lang } = await params;
  const { nav, common, footer } = await getDictionary(lang);
  const settings = await apiServer('/settings/public', { lang });
  const contact = settings?.contact;

  return (
    <>
      <Header lang={lang} nav={nav} common={common} phone={contact?.whatsapp} />
      <main id="main" tabIndex={-1}>{children}</main>
      <Footer lang={lang} words={footer} nav={nav} common={common} contact={contact} social={settings?.social} />
    </>
  );
}
