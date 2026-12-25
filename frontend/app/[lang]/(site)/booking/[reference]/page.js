import BookingDone from '@/components/booking/BookingDone';
import PageHead from '@/components/site/PageHead';
import Sheet from '@/components/site/Sheet';
import { getDictionary } from '@/i18n/dictionaries';
import { apiServer } from '@/lib/api/server';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata({ params }) {
  const { lang, reference } = await params;
  const { booking } = await getDictionary(lang);
  return pageMeta({ lang, path: `/booking/${reference}`, title: booking.done.titlePlain, index: false });
}

/** After a booking. The details are only in the tab that made it: anyone else sees the number and how to reach us. */
export default async function BookingPage({ params }) {
  const { lang, reference } = await params;
  const words = await getDictionary(lang);
  const w = words.booking.done;
  if (!/^PX-\d{4}-\d{5,}$/.test(reference)) return <PageHead lang={lang} words={words} hour="night" title={w.wrong} text={w.wrongText} />;
  const settings = await apiServer('/settings/public', { lang });
  return (
    <>
      <PageHead lang={lang} words={words} hour="night" title={w.titlePlain} />
      <Sheet seed={13}>
        <BookingDone reference={reference} words={w} phone={settings?.contact.whatsapp} lang={lang} />
      </Sheet>
    </>
  );
}
