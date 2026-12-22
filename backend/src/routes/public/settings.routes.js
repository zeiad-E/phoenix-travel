import { Router } from 'express';
import * as settingsController from '../../controllers/public/settings.controller.js';

// Mounted at /api/v1/settings.
export function settingsRoutes() {
  const router = Router();
  router.get('/public', settingsController.getPublic);
  return router;
}
