import * as itemService from '../../services/item.service.js';
import { adminItemRowView, adminItemView } from '../../views/item.view.js';

// GET /admin/items
export async function list(req, res) {
  const page = await itemService.listForAdmin(req.valid.query);
  res.json({ data: page.data.map(adminItemRowView), meta: page.meta });
}

// GET /admin/items/:id
export async function get(req, res) {
  res.json({ item: adminItemView(await itemService.get(req.valid.params.id)) });
}

// POST /admin/items
export async function create(req, res) {
  res.status(201).json({ item: adminItemView(await itemService.create(req.valid.body)) });
}

// PATCH /admin/items/:id
export async function update(req, res) {
  res.json({ item: adminItemView(await itemService.update(req.valid.params.id, req.valid.body)) });
}

// DELETE /admin/items/:id: 204 when deleted, 200 { archived: true } when kept for its bookings.
export async function remove(req, res) {
  const { archived } = await itemService.remove(req.valid.params.id);
  if (archived) res.json({ archived: true });
  else res.status(204).end();
}

// POST /admin/items/:id/duplicate
export async function duplicate(req, res) {
  res.status(201).json({ item: adminItemView(await itemService.duplicate(req.valid.params.id)) });
}
