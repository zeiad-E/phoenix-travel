import 'server-only';

const dictionaries = {
  en: () => import('./en.json').then((module) => module.default),
  ar: () => import('./ar.json').then((module) => module.default),
};

/** The words of the site in one language. Server-only, so they never end up in the browser's JavaScript. */
export const getDictionary = (lang) => dictionaries[lang]();
