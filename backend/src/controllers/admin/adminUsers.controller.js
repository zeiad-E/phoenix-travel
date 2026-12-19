import * as adminUserService from '../../services/adminUser.service.js';
import { setAuthCookies } from '../../utils/authCookies.js';
import { adminView } from '../../views/admin.view.js';

// GET /admin/admins
export async function list(_req, res) {
  const admins = await adminUserService.list();
  res.json({ data: admins.map(adminView) });
}

// POST /admin/admins
export async function create(req, res) {
  const admin = await adminUserService.create(req.valid.body);
  res.status(201).json({ admin: adminView(admin) });
}

// PATCH /admin/admins/:id. After changing their own password, the caller gets fresh cookies.
export async function update(req, res) {
  const { admin, session } = await adminUserService.update(req.admin, req.valid.params.id, req.valid.body);
  if (session) setAuthCookies(res, session);
  res.json({ admin: adminView(admin) });
}

// DELETE /admin/admins/:id
export async function remove(req, res) {
  await adminUserService.remove(req.admin, req.valid.params.id);
  res.status(204).end();
}
