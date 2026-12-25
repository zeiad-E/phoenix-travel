import { z } from 'zod';
import { SUPPORTED_PAYMENT_METHODS } from '../config/constants.js';
import { localizedSchema } from '../utils/localized.js';

// The settings the dashboard can edit (ADM-41), each with its rules and its value when unset.
// Only these keys can be read or written through the API; anything else in the Setting table
// (e.g. system.*) stays internal.

// '+20 111 240-4347' → '+201112404347'. International format, so wa.me links work. Many people
// keep the 0 of the local number (+20 0111...), which reaches nobody, so it is dropped.
export const phoneSchema = z
  .string()
  .overwrite((value) => value.replace(/[\s().-]/g, '').replace(/^\+200/, '+20'))
  .regex(/^\+[1-9]\d{7,14}$/, 'must be an international number, e.g. +201112404347');

const text = localizedSchema([], { max: 300 });
const httpsLink = z.union([z.literal(''), z.url({ protocol: /^https$/, message: 'must be an https:// link' })]);

export const SOCIAL_NETWORKS = Object.freeze(['facebook', 'instagram', 'tiktok', 'youtube']);

export const SETTINGS = Object.freeze({
  'brand.name': { schema: text, default: {} },
  'contact.phone': { schema: z.union([z.literal(''), phoneSchema]), default: '' },
  'contact.whatsapp': { schema: phoneSchema, default: '' },
  'contact.email': { schema: z.union([z.literal(''), z.email()]), default: '' },
  'contact.address': { schema: text, default: {} },
  'contact.map': {
    schema: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullable(),
    default: null,
  },
  'contact.hours': { schema: text, default: {} },
  social: {
    schema: z.strictObject(Object.fromEntries(SOCIAL_NETWORKS.map((network) => [network, httpsLink.optional()]))),
    default: {},
  },
  'booking.holdHours': { schema: z.number().int().min(1).max(168), default: 24 },
  'payments.enabled': {
    schema: z
      .array(z.enum(SUPPORTED_PAYMENT_METHODS))
      .min(1, 'enable at least one payment method')
      .overwrite((methods) => [...new Set(methods)]),
    default: ['CASH'],
  },
});

export const SETTING_KEYS = Object.freeze(Object.keys(SETTINGS));

// PUT /admin/settings: any subset of the keys above; an unknown key is an error.
export const UpdateSettingsBody = z
  .strictObject(Object.fromEntries(SETTING_KEYS.map((key) => [key, SETTINGS[key].schema.optional()])))
  .refine((body) => Object.keys(body).length > 0, 'send at least one setting');
