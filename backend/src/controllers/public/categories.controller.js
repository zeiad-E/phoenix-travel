import * as categoryService from '../../services/category.service.js';
import { categoryCardView, categoryPageView } from '../../views/category.view.js';

// GET /categories
export async function list(req, res) {
  const categories = await categoryService.listPublic();
  res.json({ data: categories.map((category) => categoryCardView(category, req.lang)) });
}

// GET /categories/:slug
export async function get(req, res) {
  const page = await categoryService.getPublicPage(req.valid.params.slug, req.valid.query);
  res.json(categoryPageView(page, req.lang));
}
