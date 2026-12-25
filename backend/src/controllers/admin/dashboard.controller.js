import * as reportService from '../../services/report.service.js';

// GET /admin/dashboard/counters
export async function counters(_req, res) {
  res.json(await reportService.counters());
}
