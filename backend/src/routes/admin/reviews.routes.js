import { Router } from 'express';
import * as reviewsController from '../../controllers/admin/reviews.controller.js';
import { validate } from '../../middlewares/validate.js';
import { IdParams } from '../../validators/common.validators.js';
import { AdminReviewQuery, UpdateReviewBody } from '../../validators/review.validators.js';

// Mounted at /api/v1/admin/reviews, behind requireAdmin.
export function adminReviewsRoutes() {
  const router = Router();
  router.get('/', validate({ query: AdminReviewQuery }), reviewsController.list);
  router.patch('/:id', validate({ params: IdParams, body: UpdateReviewBody }), reviewsController.update);
  router.delete('/:id', validate({ params: IdParams }), reviewsController.remove);
  return router;
}
