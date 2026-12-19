// Fixed values the whole backend shares. Unlike config/env.js, none of these change per deployment.

// Languages the API answers in. Interface text lives in the frontend dictionaries; this list
// only decides which keys of a LocalizedText value ({ "ar": "...", "en": "..." }) are read.
// Adding a language = add its code here and in the frontend's i18n/config.js. No schema change.
export const SUPPORTED_LANGS = Object.freeze(['en', 'ar']);
export const DEFAULT_LANG = 'en';

export const API_PREFIX = '/api/v1';

// Requests per IP across the whole API, per window. Sensitive routes (login, booking,
// reviews) add their own stricter limits.
export const API_RATE_LIMIT = Object.freeze({ windowMs: 5 * 60 * 1000, limit: 300 });

export const JSON_BODY_LIMIT = '1mb';
