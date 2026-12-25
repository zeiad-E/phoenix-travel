import { z } from 'zod';
import { PageQuery, booleanQuery, countrySchema, idSchema } from './common.validators.js';

export const REVIEW_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];

// PostgreSQL cannot store the NUL character; without this check it would be a 500.
const storable = (schema) => schema.refine((text) => !text.includes('\0'), 'contains a character that cannot be saved');

const nameSchema = storable(z.string().trim().min(1, 'is required').max(100));
const commentSchema = storable(z.string().trim().min(10).max(2000));

// The honeypot field `website` is handled before this (middlewares/honeypot.js).
export const CreateReviewBody = z.object({
  name: nameSchema,
  country: countrySchema,
  email: z.email().max(254).optional(),
  rating: z.number().int().min(1).max(5),
  comment: commentSchema,
  itemId: storable(idSchema).optional(),
});

export const ReviewQuery = PageQuery.extend({ featured: booleanQuery.optional() });

export const AdminReviewQuery = PageQuery.extend({ status: z.enum(REVIEW_STATUSES).optional() });

export const UpdateReviewBody = z
  .object({
    status: z.enum(REVIEW_STATUSES).optional(),
    featured: z.boolean().optional(),
    // null or an empty text removes the reply.
    reply: storable(z.string().trim().max(2000)).nullable().transform((reply) => reply || null).optional(),
    name: nameSchema.optional(),
    comment: commentSchema.optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'send at least one field');
