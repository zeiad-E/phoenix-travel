import { Router } from 'express';
import * as reportsController from '../../controllers/admin/reports.controller.js';
import { validate } from '../../middlewares/validate.js';
import { BookingsCsvQuery, SummaryQuery } from '../../validators/report.validators.js';

// Mounted at /api/v1/admin/reports, behind requireAdmin.
export function adminReportsRoutes() {
  const router = Router();
  router.get('/summary', validate({ query: SummaryQuery }), reportsController.summary);
  router.get('/bookings.csv', validate({ query: BookingsCsvQuery }), reportsController.bookingsCsv);
  return router;
}
