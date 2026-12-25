import { z } from 'zod';
import { MAX_NIGHTS, SUPPORTED_LANGS } from '../config/constants.js';
import { COUNTRY_CODES } from '../utils/countries.js';
import { isDateOnly, nightsBetween } from '../utils/dates.js';
import { localizedSchema } from '../utils/localized.js';
import { money } from '../utils/money.js';
import { SLUG_PATTERN } from '../utils/slug.js';

// Building blocks shared by the catalog validators.

export const idSchema = z.string().min(1).max(64);
export const IdParams = z.object({ id: idSchema });
export const SlugParams = z.object({ slug: z.string().min(1).max(80) });

export const slugSchema = z.string().max(80).regex(SLUG_PATTERN, 'must be lowercase letters and digits joined by dashes, e.g. panorama-beach-502');

// EGP amount, sent as a number or a string: 1250, "1250", "1250.5" → "1250.50". At most 2
// decimals and fits Decimal(10,2). Never a float in maths afterwards (see utils/money.js).
export const moneySchema = z
  .union([z.number(), z.string().trim()])
  .transform(String)
  .refine((value) => /^\d{1,8}(\.\d{1,2})?$/.test(value), 'must be an amount in EGP with at most 2 decimals, e.g. 1250.00')
  .transform((value) => money(value).toFixed(2));

// A price that must be paid: 0 would sell the item for free.
export const priceSchema = moneySchema.refine((value) => Number(value) > 0, 'must be more than 0');

// Years outside 2000-2099 are typing mistakes, and extreme ones do not fit the database's dates.
export const dateOnlySchema = z.string().refine((value) => isDateOnly(value) && value.startsWith('20'), 'must be a date, YYYY-MM-DD');
export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be a time, HH:MM');

// Text the admin types. Names need every language; other text may leave a language empty
// (the public site then falls back to English, I18N-06).
export const requiredText = (max = 200) => localizedSchema(SUPPORTED_LANGS, { max });
export const optionalText = (max = 5000) => localizedSchema([], { max });

// { "en": ["Wi-Fi", "Pool"], "ar": [...] }: a list per language (included, excluded, facilities).
export const textListSchema = z.object(
  Object.fromEntries(SUPPORTED_LANGS.map((lang) => [lang, z.array(z.string().trim().min(1).max(200)).max(50).optional()])),
);

export const seoSchema = z.object({ title: localizedSchema([], { max: 120 }).optional(), description: localizedSchema([], { max: 300 }).optional() });

export const latSchema = z.number().min(-90).max(90);
export const lngSchema = z.number().min(-180).max(180);

// ?page=2&pageSize=20
export const PageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

// zod runs a rule on the whole object even when one of its dates failed its own check, so a bad
// date passes here: it is already reported.
export const withinMaxNights = (start, end) => !isDateOnly(start) || !isDateOnly(end) || nightsBetween(start, end) <= MAX_NIGHTS;

// ?from&to: nights of [from, to), for calendars.
export const NightsQuery = z
  .object({ from: dateOnlySchema, to: dateOnlySchema })
  .refine((range) => range.from < range.to, { message: 'must be after from', path: ['to'] })
  .refine((range) => withinMaxNights(range.from, range.to), { message: `must be at most ${MAX_NIGHTS} nights after from`, path: ['to'] });

// ?archived=true in a query string.
export const booleanQuery = z.enum(['true', 'false']).transform((value) => value === 'true');

// Deposit rules on the final values (after a partial update is merged): NONE has no amount,
// FIXED is an amount in EGP, PERCENT is 1-100. Returns problems as validation details.
export function depositProblems(depositType, depositValue) {
  if (depositType === 'NONE' || depositType === null || depositType === undefined) return [];
  if (depositValue === null || depositValue === undefined) return [{ path: 'body.depositValue', message: `is required when depositType is ${depositType}` }];
  if (Number(depositValue) <= 0) return [{ path: 'body.depositValue', message: 'must be more than 0' }];
  if (depositType === 'PERCENT' && Number(depositValue) > 100) return [{ path: 'body.depositValue', message: 'must be 100 or less for a PERCENT deposit' }];
  return [];
}

// An ISO 3166-1 alpha-2 country code in either case: "eg" → "EG".
export const countrySchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine((code) => COUNTRY_CODES.has(code), 'must be a two-letter country code, e.g. EG');
