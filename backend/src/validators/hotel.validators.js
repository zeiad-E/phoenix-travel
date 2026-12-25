import { z } from 'zod';
import { latSchema, lngSchema, optionalText, requiredText, slugSchema, textListSchema } from './common.validators.js';

const fields = {
  slug: slugSchema,
  name: requiredText(),
  description: optionalText(),
  address: optionalText(300),
  lat: latSchema.nullable(),
  lng: lngSchema.nullable(),
  stars: z.number().int().min(1).max(5).nullable(),
  facilities: textListSchema,
  active: z.boolean(),
  sortOrder: z.number().int().min(-10000).max(10000),
};

const optional = Object.fromEntries(Object.entries(fields).map(([key, schema]) => [key, schema.optional()]));

export const CreateHotelBody = z.object({ ...optional, name: fields.name });

export const UpdateHotelBody = z.object(optional).refine((body) => Object.keys(body).length > 0, 'send at least one field');
