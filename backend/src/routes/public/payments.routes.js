import { Router } from 'express';
import * as paymentsController from '../../controllers/public/payments.controller.js';

// Mounted at /api/v1/payments.
export function paymentsRoutes() {
  const router = Router();
  router.post('/:provider/webhook', paymentsController.webhook);
  return router;
}
