import * as reportModel from '../models/report.model.js';
import { addDays, cairoToday } from '../utils/dates.js';
import { BOOKING_STATUSES } from '../validators/booking.validators.js';

const TOP_ITEMS = 10;

// ── Dashboard counters (ADM-51, RPT-03) ──

export async function counters() {
  const today = cairoToday();
  const tomorrow = addDays(today, 1);
  const [pendingBookings, pendingReviews, todayStarts, upcoming7Days] = await Promise.all([
    reportModel.countPendingBookings(new Date()),
    reportModel.countPendingReviews(),
    reportModel.countConfirmedStarts({ start: today, end: tomorrow }),
    reportModel.countConfirmedStarts({ start: tomorrow, end: addDays(tomorrow, 7) }),
  ]);
  return { pendingBookings, pendingReviews, todayStarts, upcoming7Days };
}

// ── Reports (RPT-01, RPT-02) ──

const firstOfMonth = (date) => `${date.slice(0, 7)}-01`;
const firstOfNextMonth = (date) => firstOfMonth(addDays(firstOfMonth(date), 31));

// The days asked for (both included), else the current month in Cairo.
function reportPeriod({ from, to }) {
  if (from) return { from, to };
  const today = cairoToday();
  return { from: firstOfMonth(today), to: addDays(firstOfNextMonth(today), -1) };
}

// The models take half-open ranges, so the last day becomes the day after it.
const toRange = ({ from, to }) => ({ start: from, end: addDays(to, 1) });

function monthsOf({ from, to }) {
  const months = [];
  for (let day = firstOfMonth(from); day <= to; day = firstOfNextMonth(day)) months.push(day.slice(0, 7));
  return months;
}

const round = (value, decimals) => Number(value.toFixed(decimals));

export async function summary(query) {
  const period = reportPeriod(query);
  const range = toRange(period);
  const [byStatus, byCategory, byMonth, byPaymentMethod, occupancy, topItems, nationalities, average, pending] = await Promise.all([
    reportModel.countByStatus(range),
    reportModel.totalsByCategory(range),
    reportModel.soldByMonth(range),
    reportModel.revenueByPaymentMethod(range),
    reportModel.occupancy(range),
    reportModel.topItems(range, TOP_ITEMS),
    reportModel.countByNationality(range),
    reportModel.averageApprovedRating(),
    reportModel.countPendingReviews(),
  ]);

  // Every status and every month appears, so the charts have no holes.
  const statusCounts = new Map(byStatus.map((row) => [row.status, row._count._all]));
  const months = new Map(byMonth.map((row) => [row.month, row]));
  return {
    period,
    bookingsByStatus: Object.fromEntries(BOOKING_STATUSES.map((status) => [status, statusCounts.get(status) ?? 0])),
    byCategory,
    byMonth: monthsOf(period).map((month) => months.get(month) ?? { month, bookings: 0, revenue: 0 }),
    byPaymentMethod: byPaymentMethod.map((row) => ({ paymentMethod: row.paymentMethod, revenue: row._sum.totalPrice })),
    occupancy: occupancy.map((row) => ({
      ...row,
      rate: row.availableNights > 0 ? round(row.bookedNights / row.availableNights, 4) : 0,
    })),
    topItems,
    nationalities: nationalities.map((row) => ({ nationality: row.nationality, count: row._count._all })),
    reviews: { average: average === null ? null : round(average, 2), pending },
  };
}

export async function bookings({ status, ...query }) {
  const period = reportPeriod(query);
  return { period, bookings: await reportModel.listBookings(toRange(period), status) };
}
