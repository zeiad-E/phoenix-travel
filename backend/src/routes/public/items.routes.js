import { Router } from 'express';
import * as itemsController from '../../controllers/public/items.controller.js';
import { validate } from '../../middlewares/validate.js';
import { SlugParams } from '../../validators/common.validators.js';

// Mounted at /api/v1/items.
export function itemsRoutes() {
  const router = Router();
  router.get('/:slug', validate({ params: SlugParams }), itemsController.get);
  return router;
}
