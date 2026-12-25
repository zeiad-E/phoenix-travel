import ServiceList from '@/components/home/ServiceList';
import PageHead from '@/components/site/PageHead';
import Sheet from '@/components/site/Sheet';
import { serviceRows } from '@/components/home/Services';
import { getDictionary } from '@/i18n/dictionaries';
import { apiServer } from '@/lib/api/server';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { catalog, seo } = await getDictionary(lang);
  return pageMeta({ lang, path: '/services', title: catalog.servicesTitle, description: seo.homeDescription });
}

export default async function ServicesPage({ params }) {
  const { lang } = await params;
  const words = await getDictionary(lang);
  const { data } = await apiServer('/categories', { lang, required: true });
  return (
    <>
      <PageHead lang={lang} words={words} hour="morning" title={words.catalog.servicesTitle} text={words.catalog.servicesText} />
      <Sheet seed={3}>
        <ServiceList services={serviceRows(data, words.services, lang)} heading="h2" />
      </Sheet>
    </>
  );
}
