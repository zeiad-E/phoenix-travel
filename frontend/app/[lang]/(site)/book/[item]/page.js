import { notFound, redirect } from 'next/navigation';
import BookingForm from '@/components/booking/BookingForm';
import PageHead from '@/components/site/PageHead';
import Sheet from '@/components/site/Sheet';
import { localePath } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { apiServer } from '@/lib/api/server';
import { countryList } from '@/lib/countries';
import { hourOf } from '@/lib/hours';
import { pageMeta } from '@/lib/seo';

const load = (name, lang) => apiServer(`/items/${encodeURIComponent(name)}`, { lang, required: true });

export async function generateMetadata({ params }) {
  const { lang, item: name } = await params;
  const found = await load(name, lang);
  const { booking } = await getDictionary(lang);
  return pageMeta({ lang, path: `/book/${name}`, title: `${booking.title}: ${found?.item.name ?? ''}`, index: false });
}

/** The last step: who is coming, and the price once more. The choice of days is in the address. */
export default async function BookPage({ params }) {
  const { lang, item: name } = await params;
  const found = await load(name, lang);
  if (!found) notFound();
  const { item } = found;
  const back = `/services/${item.category.slug}/${item.slug}`;
  if (!item.bookable) redirect(localePath(lang, back));
  const [words, settings] = await Promise.all([getDictionary(lang), apiServer('/settings/public', { lang })]);

  return (
    <>
      <PageHead lang={lang} words={words} hour={hourOf(item.category)} title={words.booking.form.title} text={words.booking.form.text} crumbs={[{ name: item.name, href: back }]} />
      <Sheet seed={7}>
        <BookingForm
          item={item}
          words={words.booking}
          whatsappAbout={words.common.whatsappAbout}
          back={localePath(lang, back)}
          countries={countryList(lang)}
          phone={settings?.contact.whatsapp}
          methods={settings?.payments.methods ?? ['CASH']}
          lang={lang}
        />
      </Sheet>
    </>
  );
}
