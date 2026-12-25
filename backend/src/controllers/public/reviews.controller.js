import { ipKey } from '../../middlewares/rateLimit.js';
import * as reviewService from '../../services/review.service.js';
import { SUBMITTED_REVIEW, publicReviewView } from '../../views/review.view.js';

// GET /reviews
export async function list(req, res) {
  const page = await reviewService.listPublic(req.valid.query);
  res.json({ data: page.data.map((review) => publicReviewView(review, req.lang)), meta: page.meta });
}

// GET /reviews/summary
export async function summary(_req, res) {
  res.json(await reviewService.summary());
}

// POST /reviews
export async function create(req, res) {
  await reviewService.submit(req.valid.body, ipKey(req));
  res.status(201).json(SUBMITTED_REVIEW);
}
