import { z } from 'zod';
import { DEFAULT_LANG, SUPPORTED_LANGS } from '../config/constants.js';

// LocalizedText is the JSON stored for text the admin types: { "ar": "...", "en": "..." }.

const nonEmpty = (value) => typeof value === 'string' && value.trim() !== '';

// The text in `lang`; if that is empty, the fallback language; then any language that has
// text; otherwise ''. Public pages never show a blank where a translation is missing.
export function localize(lt, lang, fallback = DEFAULT_LANG) {
  if (!lt || typeof lt !== 'object') return '';
  if (nonEmpty(lt[lang])) return lt[lang];
  if (nonEmpty(lt[fallback])) return lt[fallback];
  return Object.values(lt).find(nonEmpty) ?? '';
}

// A list per language ({ "en": ["Pool"], "ar": ["حمام سباحة"] }) → the list in `lang`, else the
// fallback language's, else any non-empty one, else [].
export function localizeList(lists, lang, fallback = DEFAULT_LANG) {
  if (!lists || typeof lists !== 'object') return [];
  const filled = (list) => Array.isArray(list) && list.length > 0;
  if (filled(lists[lang])) return lists[lang];
  if (filled(lists[fallback])) return lists[fallback];
  return Object.values(lists).find(filled) ?? [];
}

// zod schema for LocalizedText input from the dashboard. Languages in `requiredLangs` need
// non-empty text; other supported languages are optional; unknown keys are dropped.
export function localizedSchema(requiredLangs = SUPPORTED_LANGS, { max = 5000 } = {}) {
  const text = z.string().trim().max(max);
  const shape = Object.fromEntries(
    SUPPORTED_LANGS.map((lang) => [lang, requiredLangs.includes(lang) ? text.min(1, 'is required') : text.optional()]),
  );
  return z.object(shape);
}
