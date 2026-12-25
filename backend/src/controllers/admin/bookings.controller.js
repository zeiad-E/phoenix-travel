import * as bookingService from '../../services/booking.service.js';
import { adminBookingView, calendarRowView } from '../../views/booking.view.js';

// GET /admin/bookings
export async function list(req, res) {
  const { data, meta } = await bookingService.list(req.valid.query);
  res.json({ data: data.map(adminBookingView), meta });
}

// GET /admin/bookings/:id
export async function get(req, res) {
  res.json({ booking: adminBookingView(await bookingService.get(req.valid.params.id)) });
}

// POST /admin/bookings
export async function create(req, res) {
  const { booking } = await bookingService.createBooking(req.valid.body, { source: 'ADMIN', adminId: req.admin.id });
  res.status(201).json({ booking: adminBookingView(booking) });
}

// PATCH /admin/bookings/:id
export async function update(req, res) {
  res.json({ booking: adminBookingView(await bookingService.update(req.valid.params.id, req.valid.body)) });
}

// POST /admin/bookings/:id/status
export async function changeStatus(req, res) {
  res.json({ booking: adminBookingView(await bookingService.changeStatus(req.valid.params.id, req.valid.body.status, req.admin.id)) });
}

// POST /admin/bookings/:id/extend-hold
export async function extendHold(req, res) {
  res.json({ booking: adminBookingView(await bookingService.extendHold(req.valid.params.id, req.valid.body.hours)) });
}

// GET /admin/calendar
export async function calendar(req, res) {
  res.json({ data: (await bookingService.getCalendar(req.valid.query)).map(calendarRowView) });
}
