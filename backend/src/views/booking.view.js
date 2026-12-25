import { dateOut, priceOut } from './common.view.js';

// A WhatsApp chat with this number, with the text already typed. null without a number.
const whatsappUrl = (phone, text) => (phone ? `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}` : null);

const COMPANY_TEXT = {
  en: (reference) => `Hello, I have a question about my booking ${reference}`,
  ar: (reference) => `مرحبًا، لدي استفسار عن حجزي رقم ${reference}`,
};

// What the visitor gets after booking (step 7 of the flow): enough to show the thank-you page
// and to message the office about it.
export const createdBookingView = ({ booking, payment, whatsapp }, lang) => ({
  booking: {
    reference: booking.reference,
    status: booking.status,
    total: priceOut(booking.totalPrice),
    deposit: priceOut(booking.depositAmount),
    currency: 'EGP',
    holdExpiresAt: booking.holdExpiresAt,
    whatsappUrl: whatsappUrl(whatsapp, (COMPANY_TEXT[lang] ?? COMPANY_TEXT.en)(booking.reference)),
  },
  payment,
});

// What a robot that filled the hidden field gets: shaped like a real answer, with nothing saved.
export const DECOY_BOOKING = Object.freeze({ booking: { reference: null, status: 'PENDING' }, payment: { type: 'none' } });

const adminRef = (admin) => (admin ? { id: admin.id, username: admin.username } : null);

export const adminBookingView = (booking) => ({
  id: booking.id,
  reference: booking.reference,
  source: booking.source,
  status: booking.status,
  item: booking.item,
  snapshot: booking.itemSnapshot, // the item as it was when booked
  startDate: dateOut(booking.startDate),
  endDate: dateOut(booking.endDate),
  timeSlotId: booking.timeSlotId,
  routeId: booking.routeId,
  roundTrip: booking.roundTrip,
  pickupAddress: booking.pickupAddress,
  pickupTime: booking.pickupTime,
  quantity: booking.quantity,
  adults: booking.adults,
  children: booking.children,
  customerName: booking.customerName,
  customerPhone: booking.customerPhone,
  phoneIsWhatsapp: booking.phoneIsWhatsapp,
  customerEmail: booking.customerEmail,
  nationality: booking.nationality,
  whatsappUrl: booking.phoneIsWhatsapp ? whatsappUrl(booking.customerPhone, `Phoenix Travel: ${booking.reference}`) : null,
  notes: booking.notes,
  internalNotes: booking.internalNotes,
  price: booking.priceBreakdown,
  totalPrice: priceOut(booking.totalPrice),
  depositAmount: priceOut(booking.depositAmount),
  depositReceived: booking.depositReceived,
  paymentMethod: booking.paymentMethod,
  paymentStatus: booking.paymentStatus,
  holdExpiresAt: booking.holdExpiresAt,
  confirmedAt: booking.confirmedAt,
  cancelledAt: booking.cancelledAt,
  createdBy: adminRef(booking.createdByAdmin),
  statusChangedBy: adminRef(booking.statusChangedByAdmin),
  createdAt: booking.createdAt,
  updatedAt: booking.updatedAt,
});

// One room type or apartment in the calendar (ADM-22).
export const calendarRowView = ({ item, nights, bookings, blocks }) => ({
  item: {
    id: item.id,
    slug: item.slug,
    name: item.name,
    active: item.active,
    stockQuantity: item.stockQuantity,
    category: { id: item.category.id, slug: item.category.slug, name: item.category.name },
    hotel: item.hotel,
  },
  nights,
  bookings: bookings.map((booking) => ({
    id: booking.id,
    reference: booking.reference,
    status: booking.status,
    customerName: booking.customerName,
    startDate: dateOut(booking.startDate),
    endDate: dateOut(booking.endDate),
    quantity: booking.quantity,
  })),
  blocks: blocks.map((block) => ({
    id: block.id,
    startDate: dateOut(block.startDate),
    endDate: dateOut(block.endDate),
    quantity: block.quantity,
    note: block.note,
  })),
});
