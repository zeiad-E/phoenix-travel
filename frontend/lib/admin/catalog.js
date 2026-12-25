import { toNumber } from './hooks';

/** The deposit as the API wants it: no amount without a kind. */
export const depositOf = ({ depositType, depositValue }) => ({
  depositType: depositType || null,
  depositValue: ['FIXED', 'PERCENT'].includes(depositType) ? depositValue : null,
});

/** { ar: ['a', 'b'] } ↔ { ar: 'a\nb' }: a list is typed as one thing on each line. */
export const toLines = (lists) => Object.fromEntries(['ar', 'en'].map((lang) => [lang, (lists?.[lang] ?? []).join('\n')]));
export const fromLines = (texts) =>
  Object.fromEntries(['ar', 'en'].map((lang) => [lang, (texts[lang] ?? '').split('\n').map((line) => line.trim()).filter(Boolean)]));

/** What every page of the site has besides its own fields. An empty address is made from the name, or stays. */
export const pageFields = ({ slug, active, sortOrder }) => ({ ...(slug.trim() && { slug: slug.trim() }), active, sortOrder: toNumber(sortOrder) ?? 0 });
