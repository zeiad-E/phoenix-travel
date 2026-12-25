import * as bookingService from '../../services/booking.service.js';
import { createdBookingView } from '../../views/booking.view.js';

// POST /bookings/quote
export async function quote(req, res) {
  res.json({ quote: await bookingService.getQuote(req.valid.body) });
}

// POST /bookings
export async function create(req, res) {
  const { acceptTerms: _accepted, ...input } = req.valid.body;
  res.status(201).json(createdBookingView(await bookingService.createBooking(input, { source: 'WEBSITE' }), req.lang));
}
