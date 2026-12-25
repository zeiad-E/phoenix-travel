import { z } from 'zod';
import {
  PageQuery,
  booleanQuery,
  dateOnlySchema,
  idSchema,
  latSchema,
  lngSchema,
  moneySchema,
  optionalText,
  priceSchema,
  requiredText,
  seoSchema,
  slugSchema,
  textListSchema,
  timeSchema,
} from './common.validators.js';
import { DEPOSIT_TYPES } from './category.validators.js';

export const PRICE_UNITS = ['PER_NIGHT', 'PER_PERSON', 'PER_TICKET', 'PER_RIDE', 'PER_TRIP', 'PER_VEHICLE'];

// Field shapes. Rules that depend on the booking mode (details, price unit, hotel, capacity)
// are checked by the item service on the final values, since the mode comes from the category.
const fields = {
  categoryId: idSchema,
  hotelId: idSchema.nullable(),
  slug: slugSchema,
  name: requiredText(),
  summary: optionalText(500),
  description: optionalText(),
  included: textListSchema,
  excluded: textListSchema,
  address: optionalText(300),
  lat: latSchema.nullable(),
  lng: lngSchema.nullable(),
  basePrice: priceSchema.nullable(),
  childPrice: moneySchema.nullable(),
  priceUnit: z.enum(PRICE_UNITS),
  availableFrom: dateOnlySchema.nullable(),
  availableTo: dateOnlySchema.nullable(),
  stockQuantity: z.number().int().min(1).max(1000),
  capacity: z.number().int().min(1).max(100000).nullable(),
  minNights: z.number().int().min(1).max(365),
  checkInTime: timeSchema.nullable(),
  checkOutTime: timeSchema.nullable(),
  whatsappOnly: z.boolean(),
  details: z.record(z.string(), z.unknown()),
  policy: optionalText().nullable(),
  depositType: z.enum(DEPOSIT_TYPES).nullable(),
  depositValue: moneySchema.nullable(),
  active: z.boolean(),
  featured: z.boolean(),
  sortOrder: z.number().int().min(-10000).max(10000),
  seo: seoSchema,
};

const optional = Object.fromEntries(Object.entries(fields).map(([key, schema]) => [key, schema.optional()]));

export const CreateItemBody = z.object({ ...optional, categoryId: fields.categoryId, name: fields.name });

export const UpdateItemBody = z.object(optional).refine((body) => Object.keys(body).length > 0, 'send at least one field');

export const AdminItemsQuery = PageQuery.extend({
  categoryId: idSchema.optional(),
  hotelId: idSchema.optional(),
  q: z.string().trim().min(1).max(100).optional(),
  archived: booleanQuery.optional(),
});

// ── Parts of an item ─────────────────────────────────────────────────────────────────────

// A create body (every field optional except `required`) and an edit body (any non-empty subset).
function bodies(shape, required) {
  const optionalShape = Object.fromEntries(Object.entries(shape).map(([key, schema]) => [key, schema.optional()]));
  const requiredShape = Object.fromEntries(required.map((key) => [key, shape[key]]));
  return {
    create: z.object({ ...optionalShape, ...requiredShape }),
    update: z.object(optionalShape).refine((body) => Object.keys(body).length > 0, 'send at least one field'),
  };
}

const sortOrder = z.number().int().min(-10000).max(10000);

export const RouteBody = bodies(
  { from: requiredText(), to: requiredText(), price: priceSchema, roundTripPrice: priceSchema.nullable(), active: z.boolean(), sortOrder },
  ['from', 'to', 'price'],
);

export const SlotBody = bodies({ startTime: timeSchema, label: optionalText(100).nullable(), active: z.boolean(), sortOrder }, ['startTime']);

export const PriceRuleBody = bodies(
  { startDate: dateOnlySchema, endDate: dateOnlySchema, price: moneySchema, label: z.string().trim().max(60).nullable() },
  ['startDate', 'endDate', 'price'],
);

export const BlockBody = bodies(
  { startDate: dateOnlySchema, endDate: dateOnlySchema, quantity: z.number().int().min(1).max(1000), note: z.string().trim().max(200).nullable() },
  ['startDate', 'endDate'],
);
