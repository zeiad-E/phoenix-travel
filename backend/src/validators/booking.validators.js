import { z } from 'zod';
import { MAX_NIGHTS } from '../config/constants.js';
import { nightsBetween } from '../utils/dates.js';
import { NightsQuery, PageQuery, countrySchema, dateOnlySchema, idSchema, timeSchema } from './common.validators.js';
import { phoneSchema } from './settings.validators.js';

export const BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW', 'EXPIRED'];
const PAYMENT_METHODS = ['CASH', 'PAYMOB', 'FAWRY'];
const PAYMENT_STATUSES = ['UNPAID', 'PAID', 'REFUNDED', 'FAILED'];

// What is booked. Which fields are needed depends on the item's booking mode, so the booking
// service checks those (endDate, timeSlotId, routeId).
const selection = {
  itemId: idSchema,
  startDate: dateOnlySchema,
  endDate: dateOnlySchema.nullable().optional(),
  quantity: z.number().int().min(1).max(100).default(1),
  adults: z.number().int().min(1).max(500).default(1),
  children: z.number().int().min(0).max(500).default(0),
  timeSlotId: idSchema.nullable().optional(),
  routeId: idSchema.nullable().optional(),
  roundTrip: z.boolean().default(false),
  pickupAddress: z.string().trim().max(300).nullable().optional(),
  pickupTime: timeSchema.nullable().optional(),
};

const customer = {
  customerName: z.string().trim().min(2).max(80),
  customerPhone: phoneSchema,
  phoneIsWhatsapp: z.boolean().default(true),
  customerEmail: z.union([z.literal(''), z.email().max(200)]).nullable().optional(),
  nationality: countrySchema.nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).default('CASH'),
};

const withStay = (shape) =>
  z
    .object(shape)
    .refine((body) => !body.endDate || body.startDate < body.endDate, { message: 'must be after startDate', path: ['endDate'] })
    .refine((body) => !body.endDate || nightsBetween(body.startDate, body.endDate) <= MAX_NIGHTS, {
      message: `must be at most ${MAX_NIGHTS} nights after startDate`,
      path: ['endDate'],
    });

export const QuoteBody = withStay(selection);

export const CreateBookingBody = withStay({
  ...selection,
  ...customer,
  acceptTerms: z.literal(true, 'must be accepted'),
});

// A booking the office takes by phone or WhatsApp (BKG-04).
export const AdminCreateBookingBody = withStay({
  ...selection,
  ...customer,
  status: z.enum(['PENDING', 'CONFIRMED']).default('PENDING'),
  internalNotes: z.string().trim().max(2000).nullable().optional(),
});

export const UpdateBookingBody = z
  .object({
    internalNotes: z.string().trim().max(2000).nullable().optional(),
    depositReceived: z.boolean().optional(),
    paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'send at least one field');

export const BookingStatusBody = z.object({ status: z.enum(BOOKING_STATUSES) });
export const ExtendHoldBody = z.object({ hours: z.number().int().min(1).max(168) });

export const AdminBookingsQuery = PageQuery.extend({
  status: z.enum(BOOKING_STATUSES).optional(),
  categoryId: idSchema.optional(),
  itemId: idSchema.optional(),
  from: dateOnlySchema.optional(),
  to: dateOnlySchema.optional(),
  q: z.string().trim().min(1).max(100).optional(),
}).refine((query) => !query.from || !query.to || query.from <= query.to, { message: 'must not be before from', path: ['to'] });

export const CalendarQuery = NightsQuery.safeExtend({ categoryId: idSchema.optional() });
