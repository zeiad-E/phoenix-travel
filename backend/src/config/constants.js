// Fixed values the whole backend shares. Unlike config/env.js, none of these change per deployment.

// Languages the API answers in. Interface text lives in the frontend dictionaries; this list
// only decides which keys of a LocalizedText value ({ "ar": "...", "en": "..." }) are read.
// Adding a language = add its code here and in the frontend's i18n/config.js. No schema change.
export const SUPPORTED_LANGS = Object.freeze(['en', 'ar']);
export const DEFAULT_LANG = 'en';

export const API_PREFIX = '/api/v1';

// Longest stay, and longest range a calendar request may cover.
export const MAX_NIGHTS = 120;

// Payment methods the backend can take today (PAY-01: cash on arrival). Paymob and Fawry join
// this list when they are integrated; the admin can only enable methods listed here.
export const SUPPORTED_PAYMENT_METHODS = Object.freeze(['CASH']);

// Requests per IP across the whole API, per window. Sensitive routes (login, booking,
// reviews) add their own stricter limits.
export const API_RATE_LIMIT = Object.freeze({ windowMs: 5 * 60 * 1000, limit: 300 });

// New bookings one IP may make.
export const BOOKING_RATE_LIMIT = Object.freeze({ windowMs: 60 * 60 * 1000, limit: 10 });

// How often pending bookings are checked for a hold that ran out (jobs/expireHolds.js).
export const HOLD_EXPIRY_INTERVAL_MS = 5 * 60 * 1000;

export const JSON_BODY_LIMIT = '1mb';

// Largest files the dashboard may upload. The upload middleware stops anything over the video
// limit while it streams in; the media service then holds images to their own limit.
export const MAX_VIDEO_UPLOAD_BYTES = 100 * 1024 * 1024;
export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

// Widths of the WebP copies made of every photo (never wider than the original).
export const IMAGE_WIDTHS = Object.freeze([480, 960, 1600]);

// HTTP server timeouts (server.js).
// - headersTimeout: a client must send its headers quickly (stops slow-header attacks).
// - requestTimeout: the whole request, body included. Long enough for a 100 MB video on a
//   slow connection; ordinary JSON requests finish in milliseconds anyway.
// - keepAliveTimeout: longer than a typical proxy's 60 s, so the proxy closes idle connections first.
export const SERVER_TIMEOUTS = Object.freeze({
  headersTimeout: 20_000,
  requestTimeout: 15 * 60_000,
  keepAliveTimeout: 65_000,
});
