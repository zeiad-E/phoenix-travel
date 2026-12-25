import { Router } from 'express';
import * as categoriesController from '../../controllers/public/categories.controller.js';
import { validate } from '../../middlewares/validate.js';
import { CategoryPageQuery } from '../../validators/category.validators.js';
import { SlugParams } from '../../validators/common.validators.js';

// Mounted at /api/v1/categories.
export function categoriesRoutes() {
  const router = Router();
  router.get('/', categoriesController.list);
  router.get('/:slug', validate({ params: SlugParams, query: CategoryPageQuery }), categoriesController.get);
  return router;
}
