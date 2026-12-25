import { Router } from 'express';
import * as bookingsController from '../../controllers/admin/bookings.controller.js';
import { validate } from '../../middlewares/validate.js';
import {
  AdminBookingsQuery,
  AdminCreateBookingBody,
  BookingStatusBody,
  CalendarQuery,
  ExtendHoldBody,
  UpdateBookingBody,
} from '../../validators/booking.validators.js';
import { IdParams } from '../../validators/common.validators.js';

// Mounted at /api/v1/admin/bookings, behind requireAdmin.
export function adminBookingsRoutes() {
  const router = Router();
  router.get('/', validate({ query: AdminBookingsQuery }), bookingsController.list);
  router.post('/', validate({ body: AdminCreateBookingBody }), bookingsController.create);
  router.get('/:id', validate({ params: IdParams }), bookingsController.get);
  router.patch('/:id', validate({ params: IdParams, body: UpdateBookingBody }), bookingsController.update);
  router.post('/:id/status', validate({ params: IdParams, body: BookingStatusBody }), bookingsController.changeStatus);
  router.post('/:id/extend-hold', validate({ params: IdParams, body: ExtendHoldBody }), bookingsController.extendHold);
  return router;
}

// Mounted at /api/v1/admin/calendar, behind requireAdmin.
export function adminCalendarRoutes() {
  const router = Router();
  router.get('/', validate({ query: CalendarQuery }), bookingsController.calendar);
  return router;
}
