import PageHead from '@/components/site/PageHead';
import Prose from '@/components/site/Prose';
import Sheet from '@/components/site/Sheet';
import { getDictionary } from '@/i18n/dictionaries';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { privacy } = await getDictionary(lang);
  return pageMeta({ lang, path: '/privacy', title: privacy.title, description: privacy.description });
}

export default async function PrivacyPage({ params }) {
  const { lang } = await params;
  const words = await getDictionary(lang);
  return (
    <>
      <PageHead lang={lang} words={words} title={words.privacy.title} />
      <Sheet seed={41}>
        <Prose sections={words.privacy.sections} />
      </Sheet>
    </>
  );
}
