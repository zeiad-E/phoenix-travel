import * as healthService from '../services/health.service.js';
import { healthView } from '../views/health.view.js';

// GET /api/v1/health: 200 when everything is up, 503 when the database is not reachable,
// so Docker and load balancers can tell a broken instance apart.
export async function getHealth(_req, res) {
  const result = await healthService.checkHealth();
  res.set('Cache-Control', 'no-store');
  res.status(result.ok ? 200 : 503).json(healthView(result));
}
