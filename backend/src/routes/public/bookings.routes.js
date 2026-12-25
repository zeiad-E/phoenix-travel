import { Router } from 'express';
import { BOOKING_RATE_LIMIT } from '../../config/constants.js';
import * as bookingsController from '../../controllers/public/bookings.controller.js';
import { honeypot } from '../../middlewares/honeypot.js';
import { createRateLimiter, ipKey } from '../../middlewares/rateLimit.js';
import { validate } from '../../middlewares/validate.js';
import { CreateBookingBody, QuoteBody } from '../../validators/booking.validators.js';
import { DECOY_BOOKING } from '../../views/booking.view.js';

// Mounted at /api/v1/bookings.
export function bookingsRoutes() {
  const router = Router();
  const bookingLimit = createRateLimiter({
    ...BOOKING_RATE_LIMIT,
    code: 'TOO_MANY_BOOKINGS',
    message: 'Too many bookings from your connection. Try again later or contact us on WhatsApp.',
    keyGenerator: ipKey,
  });
  router.post('/quote', validate({ body: QuoteBody }), bookingsController.quote);
  // The limit comes after validation, so typing mistakes do not use it up.
  router.post('/', honeypot(DECOY_BOOKING), validate({ body: CreateBookingBody }), bookingLimit, bookingsController.create);
  return router;
}
