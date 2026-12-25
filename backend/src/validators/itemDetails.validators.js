import { z } from 'zod';
import { optionalText } from './common.validators.js';

// Display fields that differ per booking mode, stored in Item.details. Fields business logic
// reads (price, stock, capacity, dates) are real columns instead. Feature and amenity values are
// keys ("kitchen", "air-conditioning") that the frontend translates.

const count = (min, max) => z.number().int().min(min).max(max);
const keys = z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a key like air-conditioning').max(40)).max(40);

const SCHEMAS = {
  UNIT: z.strictObject({
    building: optionalText(120).optional(),
    apartmentNo: z.string().trim().max(20).optional(),
    rooms: count(0, 20),
    beds: count(1, 50),
    bathrooms: count(0, 20),
    maxGuests: count(1, 50),
    floor: count(-5, 200).optional(),
    view: z.enum(['sea', 'street', 'garden', 'other']).optional(),
    amenities: keys.default([]),
    beachDistanceM: count(0, 100000).optional(),
  }),
  STOCK: z.strictObject({
    maxGuests: count(1, 50),
    bedType: optionalText(120).optional(),
    features: keys.default([]),
  }),
  ROUTE: z.strictObject({
    seats: count(1, 100),
    luggage: count(0, 200),
  }),
  ACTIVITY: z.strictObject({
    durationMinutes: count(1, 10080).optional(),
    minAge: count(0, 99).optional(),
    meetingPoint: optionalText(200).optional(),
    transportIncluded: z.boolean().optional(),
  }),
  INQUIRY: z.strictObject({
    indicativePrice: optionalText(200).optional(),
    schedule: optionalText(500).optional(),
  }),
};

export const detailsSchemaFor = (bookingMode) => SCHEMAS[bookingMode];

// The details keys that hold LocalizedText, localized on public pages.
export const TEXT_DETAILS = Object.freeze({
  UNIT: ['building'],
  STOCK: ['bedType'],
  ROUTE: [],
  ACTIVITY: ['meetingPoint'],
  INQUIRY: ['indicativePrice', 'schedule'],
});

// Price units that make sense per mode; the first is the default.
export const PRICE_UNITS_BY_MODE = Object.freeze({
  STOCK: ['PER_NIGHT'],
  UNIT: ['PER_NIGHT'],
  ROUTE: ['PER_VEHICLE', 'PER_TRIP'],
  ACTIVITY: ['PER_PERSON', 'PER_TICKET', 'PER_RIDE'],
  INQUIRY: ['PER_PERSON', 'PER_TRIP', 'PER_VEHICLE', 'PER_TICKET', 'PER_RIDE', 'PER_NIGHT'],
});

// Modes priced and booked by the night: they take price rules and availability blocks.
export const NIGHTLY_MODES = Object.freeze(['STOCK', 'UNIT']);
