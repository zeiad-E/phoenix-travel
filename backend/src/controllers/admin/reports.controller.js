import * as reportService from '../../services/report.service.js';
import { bookingsCsvView, summaryView } from '../../views/report.view.js';

// GET /admin/reports/summary
export async function summary(req, res) {
  res.json(summaryView(await reportService.summary(req.valid.query)));
}

// GET /admin/reports/bookings.csv
export async function bookingsCsv(req, res) {
  const { fileName, csv } = bookingsCsvView(await reportService.bookings(req.valid.query));
  res.attachment(fileName).send(csv); // attachment() also sets the type: text/csv in UTF-8
}
