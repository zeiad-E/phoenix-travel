import { Router } from 'express';
import * as dashboardController from '../../controllers/admin/dashboard.controller.js';

// Mounted at /api/v1/admin/dashboard, behind requireAdmin.
export function adminDashboardRoutes() {
  const router = Router();
  router.get('/counters', dashboardController.counters);
  return router;
}
