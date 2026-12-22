import { Router } from 'express';
import * as hotelsController from '../../controllers/public/hotels.controller.js';
import { validate } from '../../middlewares/validate.js';
import { SlugParams } from '../../validators/common.validators.js';

// Mounted at /api/v1/hotels.
export function hotelsRoutes() {
  const router = Router();
  router.get('/', hotelsController.list);
  router.get('/:slug', validate({ params: SlugParams }), hotelsController.get);
  return router;
}
