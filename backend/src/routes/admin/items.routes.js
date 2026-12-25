import { Router } from 'express';
import * as itemsController from '../../controllers/admin/items.controller.js';
import * as mediaController from '../../controllers/admin/media.controller.js';
import * as partsController from '../../controllers/admin/itemParts.controller.js';
import { validate } from '../../middlewares/validate.js';
import { IdParams } from '../../validators/common.validators.js';
import { MediaLinksBody } from '../../validators/media.validators.js';
import {
  AdminItemsQuery,
  BlockBody,
  CreateItemBody,
  PriceRuleBody,
  RouteBody,
  SlotBody,
  UpdateItemBody,
} from '../../validators/item.validators.js';

const PARTS = [
  ['routes', RouteBody, partsController.routes],
  ['slots', SlotBody, partsController.slots],
  ['price-rules', PriceRuleBody, partsController.priceRules],
  ['blocks', BlockBody, partsController.blocks],
];

// Mounted at /api/v1/admin/items, behind requireAdmin.
export function adminItemsRoutes() {
  const router = Router();
  router.get('/', validate({ query: AdminItemsQuery }), itemsController.list);
  router.post('/', validate({ body: CreateItemBody }), itemsController.create);
  router.get('/:id', validate({ params: IdParams }), itemsController.get);
  router.patch('/:id', validate({ params: IdParams, body: UpdateItemBody }), itemsController.update);
  router.delete('/:id', validate({ params: IdParams }), itemsController.remove);
  router.post('/:id/duplicate', validate({ params: IdParams }), itemsController.duplicate);
  router.put('/:id/media', validate({ params: IdParams, body: MediaLinksBody }), mediaController.setLinks('item'));
  for (const [path, body, controller] of PARTS) {
    router.get(`/:id/${path}`, validate({ params: IdParams }), controller.list);
    router.post(`/:id/${path}`, validate({ params: IdParams, body: body.create }), controller.create);
  }
  return router;
}

// Mounted at /api/v1/admin/<part> (routes, slots, price-rules, blocks): edit and delete one part.
export const adminItemPartRoutes = PARTS.map(([path, body, controller]) => [
  `/${path}`,
  () => {
    const router = Router();
    router.patch('/:id', validate({ params: IdParams, body: body.update }), controller.update);
    router.delete('/:id', validate({ params: IdParams }), controller.remove);
    return router;
  },
]);
