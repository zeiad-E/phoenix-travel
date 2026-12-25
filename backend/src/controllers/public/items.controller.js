import * as availabilityService from '../../services/availability.service.js';
import * as itemService from '../../services/item.service.js';
import { itemPageView } from '../../views/item.view.js';

// GET /items/:slug
export async function get(req, res) {
  res.json({ item: itemPageView(await itemService.getPublic(req.valid.params.slug), req.lang) });
}

// GET /items/:slug/availability?from&to
export async function availability(req, res) {
  res.json({ data: await availabilityService.getPublicCalendar(req.valid.params.slug, req.valid.query) });
}
