import { Router } from 'express';
import * as mediaController from '../../controllers/admin/media.controller.js';
import { uploadFile } from '../../middlewares/upload.js';
import { validate } from '../../middlewares/validate.js';
import { IdParams } from '../../validators/common.validators.js';
import { CreateEmbedBody, MediaQuery, UpdateMediaBody } from '../../validators/media.validators.js';

// A JSON body is checked only when no file came: a file upload has nothing else to check here.
const embedBodyUnlessFile = (req, res, next) => (req.file ? next() : validate({ body: CreateEmbedBody })(req, res, next));

// Mounted at /api/v1/admin/media, behind requireAdmin.
export function adminMediaRoutes() {
  const router = Router();
  router.get('/', validate({ query: MediaQuery }), mediaController.list);
  router.post('/', uploadFile(), embedBodyUnlessFile, mediaController.create);
  router.patch('/:id', validate({ params: IdParams, body: UpdateMediaBody }), mediaController.update);
  router.delete('/:id', validate({ params: IdParams }), mediaController.remove);
  return router;
}
