import { formatPrice } from '@/lib/format';
import { nightsText, statusOf, whenOf } from '@/lib/admin/bookings';
import { useAdmin } from '../AdminContext';
import { Chip, Table } from '../kit';

export default function BookingTable({ label, bookings, onOpen }) {
  const { w, t, lang } = useAdmin();
  return (
    <Table
      label={label}
      head={[w.bookings.customer, w.bookings.item, w.bookings.dates, w.bookings.total, w.common.status]}
      rows={bookings.map((booking) => ({
        key: booking.id,
        onOpen: () => onOpen(booking.id),
        cells: [
          <span key="who">{booking.customerName}<small dir="ltr">{booking.reference}</small></span>,
          <span key="what">{t(booking.snapshot?.name ?? booking.item.name)}{booking.snapshot?.hotelName && <small>{t(booking.snapshot.hotelName)}</small>}</span>,
          <span key="when">{whenOf(booking, w, lang)}<small>{nightsText(booking, w, lang)}</small></span>,
          formatPrice(booking.totalPrice, lang),
          <Chip key="status" status={statusOf(booking)}>{w.status[statusOf(booking)]}</Chip>,
        ],
      }))}
    />
  );
}
