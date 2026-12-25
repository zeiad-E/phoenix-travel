import Link from 'next/link';
import { localePath } from '@/i18n/config';
import JsonLd from './JsonLd';
import Photo from './Photo';
import { absolute } from '@/lib/seo';
import s from './PageHead.module.css';

/**
 * The top of every page but the home page: one flat colour, taken from the hour of the day the page
 * belongs to, with an optional photo painted beside the title. `crumbs` are the pages above this one.
 */
export default function PageHead({ lang, words, hour, title, text, crumbs = [], media, children }) {
  const path = [{ name: words.nav.homeShort, href: '/' }, ...crumbs];
  return (
    <div className={s.head} data-hour={hour}>
      <div className={`wrap ${s.inner}`}>
        <div className={s.words}>
          {crumbs.length > 0 && (
            <nav aria-label={words.catalog.crumbs}>
              <ol className={s.crumbs}>
                {path.map((crumb) => (
                  <li key={crumb.href}><Link href={localePath(lang, crumb.href)}>{crumb.name}</Link></li>
                ))}
              </ol>
              <JsonLd
                data={{
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    ...path.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: absolute(localePath(lang, crumb.href)) })),
                    { '@type': 'ListItem', position: path.length + 1, name: title },
                  ],
                }}
              />
            </nav>
          )}
          <h1>{title}</h1>
          {text && <p>{text}</p>}
          {children}
        </div>
        {media && (
          <div className={s.painting}>
            <Photo media={{ ...media, alt: '' }} sizes="(max-width: 820px) 80vw, 34rem" loading="eager" fetchPriority="high" />
          </div>
        )}
      </div>
    </div>
  );
}
