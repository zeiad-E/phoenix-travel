import { Router } from 'express';
import * as adminUsersController from '../../controllers/admin/adminUsers.controller.js';
import { validate } from '../../middlewares/validate.js';
import { AdminIdParams, CreateAdminBody, UpdateAdminBody } from '../../validators/admin.validators.js';

// Mounted at /api/v1/admin/admins, behind requireAdmin (see routes/index.js).
export function adminUsersRoutes() {
  const router = Router();
  router.get('/', adminUsersController.list);
  router.post('/', validate({ body: CreateAdminBody }), adminUsersController.create);
  router.patch('/:id', validate({ params: AdminIdParams, body: UpdateAdminBody }), adminUsersController.update);
  router.delete('/:id', validate({ params: AdminIdParams }), adminUsersController.remove);
  return router;
}
