import * as reviewService from '../../services/review.service.js';
import { adminReviewView } from '../../views/review.view.js';

// GET /admin/reviews
export async function list(req, res) {
  const page = await reviewService.listForAdmin(req.valid.query);
  res.json({ data: page.data.map(adminReviewView), meta: page.meta });
}

// PATCH /admin/reviews/:id
export async function update(req, res) {
  res.json({ review: adminReviewView(await reviewService.update(req.valid.params.id, req.valid.body)) });
}

// DELETE /admin/reviews/:id
export async function remove(req, res) {
  await reviewService.remove(req.valid.params.id);
  res.status(204).end();
}
