import Link from 'next/link';
import PageHead from '@/components/site/PageHead';
import Prose from '@/components/site/Prose';
import Sheet from '@/components/site/Sheet';
import { localePath } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { pageMeta } from '@/lib/seo';

const PICTURE = { src: '/voyage/morning.webp', variants: {}, width: 1200, height: 750 };

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { about } = await getDictionary(lang);
  return pageMeta({ lang, path: '/about', title: about.title, description: about.description });
}

export default async function AboutPage({ params }) {
  const { lang } = await params;
  const words = await getDictionary(lang);
  const { about } = words;
  return (
    <>
      <PageHead lang={lang} words={words} hour="morning" title={about.title} text={about.lead} media={PICTURE} />
      <Sheet seed={19}>
        <Prose sections={about.sections}>
          <Link className="button" href={localePath(lang, '/services')}>{about.cta}</Link>
        </Prose>
      </Sheet>
    </>
  );
}
