import * as paymentService from '../../services/payment.service.js';

// POST /payments/:provider/webhook. The body is checked by the provider's signature, not a schema.
export async function webhook(req, res) {
  const { body, query, headers } = req;
  await paymentService.handleWebhook(req.params.provider, { body, query, headers });
  res.json({ received: true });
}
