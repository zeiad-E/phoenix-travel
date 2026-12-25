import { Router } from 'express';
import * as categoriesController from '../../controllers/admin/categories.controller.js';
import { validate } from '../../middlewares/validate.js';
import { CreateCategoryBody, UpdateCategoryBody } from '../../validators/category.validators.js';
import { IdParams } from '../../validators/common.validators.js';

// Mounted at /api/v1/admin/categories, behind requireAdmin.
export function adminCategoriesRoutes() {
  const router = Router();
  router.get('/', categoriesController.list);
  router.post('/', validate({ body: CreateCategoryBody }), categoriesController.create);
  router.get('/:id', validate({ params: IdParams }), categoriesController.get);
  router.patch('/:id', validate({ params: IdParams, body: UpdateCategoryBody }), categoriesController.update);
  router.delete('/:id', validate({ params: IdParams }), categoriesController.remove);
  return router;
}
