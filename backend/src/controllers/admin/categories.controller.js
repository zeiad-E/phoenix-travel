import * as categoryService from '../../services/category.service.js';
import { adminCategoryView } from '../../views/category.view.js';

// GET /admin/categories
export async function list(_req, res) {
  res.json({ data: (await categoryService.listAll()).map(adminCategoryView) });
}

// GET /admin/categories/:id
export async function get(req, res) {
  res.json({ category: adminCategoryView(await categoryService.get(req.valid.params.id)) });
}

// POST /admin/categories
export async function create(req, res) {
  res.status(201).json({ category: adminCategoryView(await categoryService.create(req.valid.body)) });
}

// PATCH /admin/categories/:id
export async function update(req, res) {
  res.json({ category: adminCategoryView(await categoryService.update(req.valid.params.id, req.valid.body)) });
}

// DELETE /admin/categories/:id
export async function remove(req, res) {
  await categoryService.remove(req.valid.params.id);
  res.status(204).end();
}
