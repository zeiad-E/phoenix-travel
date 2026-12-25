import Link from 'next/link';
import { lang as currentLang } from 'next/root-params';
import PageHead from '@/components/site/PageHead';
import { localePath } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import s from './notice.module.css';

export default async function NotFound() {
  const lang = await currentLang();
  const words = await getDictionary(lang);
  const w = words.missing;
  return (
    <div className={s.notice}>
      <title>{w.title}</title>
      <PageHead lang={lang} words={words} hour="night" title={w.title} text={w.text}>
        <p className={s.actions}>
          <Link className="button" href={localePath(lang)}>{w.cta}</Link>
          <Link className="button" data-kind="quiet" href={localePath(lang, '/services')}>{w.services}</Link>
        </p>
      </PageHead>
    </div>
  );
}
