/** Each service has its hour of the day in Matrouh, as in the voyage on the home page. The colours are in PageHead. */
const BY_SLUG = { 'yacht-trips': 'morning', 'water-games': 'noon', 'aqua-park': 'noon', safari: 'night' };
const BY_MODE = { UNIT: 'afternoon', STOCK: 'afternoon', ROUTE: 'sunrise', INQUIRY: 'morning', ACTIVITY: 'noon' };

export const hourOf = ({ slug, bookingMode }) => BY_SLUG[slug] ?? BY_MODE[bookingMode];
