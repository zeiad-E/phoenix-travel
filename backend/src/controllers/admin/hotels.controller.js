import * as hotelService from '../../services/hotel.service.js';
import { adminHotelView } from '../../views/hotel.view.js';

// GET /admin/hotels
export async function list(_req, res) {
  res.json({ data: (await hotelService.listAll()).map(adminHotelView) });
}

// GET /admin/hotels/:id
export async function get(req, res) {
  res.json({ hotel: adminHotelView(await hotelService.get(req.valid.params.id)) });
}

// POST /admin/hotels
export async function create(req, res) {
  res.status(201).json({ hotel: adminHotelView(await hotelService.create(req.valid.body)) });
}

// PATCH /admin/hotels/:id
export async function update(req, res) {
  res.json({ hotel: adminHotelView(await hotelService.update(req.valid.params.id, req.valid.body)) });
}

// DELETE /admin/hotels/:id
export async function remove(req, res) {
  await hotelService.remove(req.valid.params.id);
  res.status(204).end();
}
