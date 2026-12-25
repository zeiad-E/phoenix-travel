import { toCsv } from '../utils/csv.js';
import { cairoToday } from '../utils/dates.js';
import { dateOut, priceOut } from './common.view.js';

// Names stay in every language ({ en, ar }), like the rest of the dashboard's responses.
export const summaryView = (report) => ({
  period: report.period,
  bookingsByStatus: report.bookingsByStatus,
  bookingsByCategory: report.byCategory.map(({ categoryId, slug, name, count }) => ({ categoryId, slug, name, count })),
  revenueByCategory: report.byCategory.map(({ categoryId, slug, name, revenue }) => ({ categoryId, slug, name, revenue: priceOut(revenue) })),
  revenueByMonth: report.byMonth.map((row) => ({ ...row, revenue: priceOut(row.revenue) })),
  revenueByPaymentMethod: report.byPaymentMethod.map((row) => ({ ...row, revenue: priceOut(row.revenue) })),
  occupancy: report.occupancy,
  topItems: report.topItems.map((row) => ({ ...row, revenue: priceOut(row.revenue) })),
  nationalities: report.nationalities,
  reviews: report.reviews,
});

const yesNo = (value) => (value ? 'yes' : 'no');
// The name as it was booked (BKG-05), else the item's current one.
const itemName = (booking, lang) => (booking.itemSnapshot?.name ?? booking.item.name)[lang];

const routeName = (route) => route && `${route.from.en} → ${route.to.en}`;

// The file's columns, in order: [header, value of a booking].
const COLUMNS = [
  ['Reference', (b) => b.reference],
  ['Status', (b) => b.status],
  ['Source', (b) => b.source],
  ['Start date', (b) => dateOut(b.startDate)],
  ['End date', (b) => dateOut(b.endDate)],
  ['Category', (b) => b.itemSnapshot?.categorySlug ?? b.item.category.slug],
  ['Item (English)', (b) => itemName(b, 'en')],
  ['Item (Arabic)', (b) => itemName(b, 'ar')],
  ['Hotel', (b) => b.itemSnapshot?.hotelName?.en],
  ['Time slot', (b) => b.itemSnapshot?.timeSlot?.startTime],
  ['Route', (b) => routeName(b.itemSnapshot?.route)],
  ['Round trip', (b) => (b.itemSnapshot?.route ? yesNo(b.roundTrip) : null)],
  ['Pickup time', (b) => b.pickupTime],
  ['Pickup address', (b) => b.pickupAddress],
  ['Quantity', (b) => b.quantity],
  ['Adults', (b) => b.adults],
  ['Children', (b) => b.children],
  ['Customer', (b) => b.customerName],
  ['Phone', (b) => b.customerPhone],
  ['Phone has WhatsApp', (b) => yesNo(b.phoneIsWhatsapp)],
  ['Email', (b) => b.customerEmail],
  ['Nationality', (b) => b.nationality],
  ['Notes', (b) => b.notes],
  ['Total (EGP)', (b) => priceOut(b.totalPrice)],
  ['Deposit (EGP)', (b) => priceOut(b.depositAmount)],
  ['Deposit received', (b) => yesNo(b.depositReceived)],
  ['Payment method', (b) => b.paymentMethod],
  ['Payment status', (b) => b.paymentStatus],
  ['Booked on', (b) => cairoToday(b.createdAt)],
];

export const bookingsCsvView = ({ period, bookings }) => ({
  fileName: `bookings_${period.from}_${period.to}.csv`,
  csv: toCsv(
    COLUMNS.map(([header]) => header),
    bookings.map((booking) => COLUMNS.map(([, value]) => value(booking))),
  ),
});
