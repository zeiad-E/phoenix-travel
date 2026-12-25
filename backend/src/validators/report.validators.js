import { z } from 'zod';
import { isDateOnly, nightsBetween } from '../utils/dates.js';
import { dateOnlySchema } from './common.validators.js';

export const BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW', 'EXPIRED'];
const MAX_REPORT_DAYS = 366; // a full leap year

// ?from=2027-08-01&to=2027-08-31: both days included. Send both, or neither for the current month.
const period = { from: dateOnlySchema.optional(), to: dateOnlySchema.optional() };

function checkPeriod({ from, to }, ctx) {
  const problem = (field, message) => ctx.addIssue({ code: 'custom', path: [field], message });
  if (!from && !to) return;
  // zod runs this even when a date failed its own check; that problem is already reported.
  if ([from, to].some((date) => date && !isDateOnly(date))) return;
  if (!from) problem('from', 'is required together with to');
  else if (!to) problem('to', 'is required together with from');
  else if (to < from) problem('to', 'must not be before from');
  else if (nightsBetween(from, to) + 1 > MAX_REPORT_DAYS) problem('to', `the period can be at most ${MAX_REPORT_DAYS} days`);
}

export const SummaryQuery = z.object(period).superRefine(checkPeriod);
export const BookingsCsvQuery = z.object({ ...period, status: z.enum(BOOKING_STATUSES).optional() }).superRefine(checkPeriod);
