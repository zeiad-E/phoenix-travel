import { Router } from 'express';
import * as reviewsController from '../../controllers/public/reviews.controller.js';
import { honeypot } from '../../middlewares/honeypot.js';
import { createRateLimiter, ipKey } from '../../middlewares/rateLimit.js';
import { validate } from '../../middlewares/validate.js';
import { CreateReviewBody, ReviewQuery } from '../../validators/review.validators.js';
import { SUBMITTED_REVIEW } from '../../views/review.view.js';

const reviewLimiter = () =>
  createRateLimiter({
    windowMs: 24 * 60 * 60 * 1000,
    limit: 3,
    keyGenerator: ipKey,
    code: 'TOO_MANY_REVIEWS',
    message: 'You can send 3 reviews a day. Please try again tomorrow.',
  });

// Mounted at /api/v1/reviews.
export function reviewsRoutes() {
  const router = Router();
  router.get('/', validate({ query: ReviewQuery }), reviewsController.list);
  router.get('/summary', reviewsController.summary);
  // The limit comes after validation, so a visitor's typing mistakes do not use it up.
  router.post('/', honeypot(SUBMITTED_REVIEW), validate({ body: CreateReviewBody }), reviewLimiter(), reviewsController.create);
  return router;
}
