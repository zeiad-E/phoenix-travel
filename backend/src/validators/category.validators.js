import { z } from 'zod';
import { MAX_NIGHTS } from '../config/constants.js';
import { nightsBetween } from '../utils/dates.js';
import { idSchema, moneySchema, optionalText, requiredText, seoSchema, slugSchema, PageQuery, dateOnlySchema } from './common.validators.js';

export const BOOKING_MODES = ['STOCK', 'UNIT', 'ROUTE', 'ACTIVITY', 'INQUIRY'];
export const DEPOSIT_TYPES = ['NONE', 'FIXED', 'PERCENT'];

const fields = {
  slug: slugSchema,
  bookingMode: z.enum(BOOKING_MODES),
  name: requiredText(),
  summary: optionalText(500),
  description: optionalText(),
  coverMediaId: idSchema.nullable(),
  icon: z.string().trim().max(40).nullable(),
  active: z.boolean(),
  whatsappOnly: z.boolean(),
  sortOrder: z.number().int().min(-10000).max(10000),
  policy: optionalText(),
  depositType: z.enum(DEPOSIT_TYPES),
  depositValue: moneySchema.nullable(),
  seo: seoSchema,
};

export const CreateCategoryBody = z.object({
  ...Object.fromEntries(Object.entries(fields).map(([key, schema]) => [key, schema.optional()])),
  bookingMode: fields.bookingMode,
  name: fields.name,
});

export const UpdateCategoryBody = z
  .object(Object.fromEntries(Object.entries(fields).map(([key, schema]) => [key, schema.optional()])))
  .refine((body) => Object.keys(body).length > 0, 'send at least one field');

// GET /categories/:slug. The date and guest filters are checked now and applied once the
// booking engine (P5) can tell which items are free.
export const CategoryPageQuery = PageQuery.extend({
  q: z.string().trim().min(1).max(100).optional(),
  minPrice: moneySchema.optional(),
  maxPrice: moneySchema.optional(),
  from: dateOnlySchema.optional(),
  to: dateOnlySchema.optional(),
  guests: z.coerce.number().int().min(1).max(100).optional(),
})
  .refine((query) => !query.minPrice || !query.maxPrice || Number(query.minPrice) <= Number(query.maxPrice), {
    message: 'must not be more than maxPrice',
    path: ['minPrice'],
  })
  .refine((query) => Boolean(query.from) === Boolean(query.to), { message: 'send both from and to', path: ['to'] })
  .refine((query) => !query.from || query.from < query.to, { message: 'must be after from', path: ['to'] })
  .refine((query) => !query.from || nightsBetween(query.from, query.to) <= MAX_NIGHTS, { message: `must be at most ${MAX_NIGHTS} nights after from`, path: ['to'] });
