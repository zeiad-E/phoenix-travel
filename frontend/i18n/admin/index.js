import 'server-only';
import { getDictionary } from '../dictionaries';

const dictionaries = {
  en: () => import('./en.json').then((module) => module.default),
  ar: () => import('./ar.json').then((module) => module.default),
};

/** The dashboard's words, with the few it shares with the site, so both say the same thing. */
export async function getAdminDictionary(lang) {
  const [words, { units, item, booking }] = await Promise.all([dictionaries[lang](), getDictionary(lang)]);
  return { ...words, lang, units, amenity: item.amenity, view: item.view, pay: { lines: booking.lines, total: booking.total, deposit: booking.deposit }, calendarWords: booking };
}
