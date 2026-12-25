import PageHead from '@/components/site/PageHead';
import Prose from '@/components/site/Prose';
import Sheet from '@/components/site/Sheet';
import { getDictionary } from '@/i18n/dictionaries';
import { apiServer } from '@/lib/api/server';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { terms } = await getDictionary(lang);
  return pageMeta({ lang, path: '/terms', title: terms.title, description: terms.description });
}

export default async function TermsPage({ params }) {
  const { lang } = await params;
  const words = await getDictionary(lang);
  const settings = await apiServer('/settings/public', { lang });

  return (
    <>
      <PageHead lang={lang} words={words} title={words.terms.title} />
      <Sheet seed={41}>
        <Prose sections={words.terms.sections} values={{ hours: settings?.booking.holdHours ?? 24 }} />
      </Sheet>
    </>
  );
}
