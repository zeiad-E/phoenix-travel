import * as hotelService from '../../services/hotel.service.js';
import { hotelCardView, hotelPageView } from '../../views/hotel.view.js';

// GET /hotels
export async function list(req, res) {
  const hotels = await hotelService.listPublic();
  res.json({ data: hotels.map((hotel) => hotelCardView(hotel, req.lang)) });
}

// GET /hotels/:slug
export async function get(req, res) {
  res.json(hotelPageView(await hotelService.getPublic(req.valid.params.slug), req.lang));
}
