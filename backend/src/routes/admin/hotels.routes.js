import { Router } from 'express';
import * as hotelsController from '../../controllers/admin/hotels.controller.js';
import * as mediaController from '../../controllers/admin/media.controller.js';
import { validate } from '../../middlewares/validate.js';
import { IdParams } from '../../validators/common.validators.js';
import { CreateHotelBody, UpdateHotelBody } from '../../validators/hotel.validators.js';
import { MediaLinksBody } from '../../validators/media.validators.js';

// Mounted at /api/v1/admin/hotels, behind requireAdmin.
export function adminHotelsRoutes() {
  const router = Router();
  router.get('/', hotelsController.list);
  router.post('/', validate({ body: CreateHotelBody }), hotelsController.create);
  router.get('/:id', validate({ params: IdParams }), hotelsController.get);
  router.patch('/:id', validate({ params: IdParams, body: UpdateHotelBody }), hotelsController.update);
  router.delete('/:id', validate({ params: IdParams }), hotelsController.remove);
  router.put('/:id/media', validate({ params: IdParams, body: MediaLinksBody }), mediaController.setLinks('hotel'));
  return router;
}
