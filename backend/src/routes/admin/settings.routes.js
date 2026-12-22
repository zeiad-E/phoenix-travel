import { Router } from 'express';
import * as settingsController from '../../controllers/admin/settings.controller.js';
import { validate } from '../../middlewares/validate.js';
import { UpdateSettingsBody } from '../../validators/settings.validators.js';

// Mounted at /api/v1/admin/settings, behind requireAdmin.
export function adminSettingsRoutes() {
  const router = Router();
  router.get('/', settingsController.list);
  router.put('/', validate({ body: UpdateSettingsBody }), settingsController.update);
  return router;
}
