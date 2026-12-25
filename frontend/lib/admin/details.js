import { toNumber } from './hooks';

/** The fields of a service that depend on its way of booking, in the order they are asked. */
const number = (name, min, max, required) => ({ name, kind: 'number', min, max, required });
export const DETAILS = {
  UNIT: [number('rooms', 0, 20, true), number('beds', 1, 50, true), number('bathrooms', 0, 20, true), number('maxGuests', 1, 50, true), number('floor', -5, 200), number('beachDistanceM', 0, 100000), { name: 'apartmentNo', kind: 'text' }, { name: 'view', kind: 'view' }, { name: 'building', kind: 'words' }, { name: 'amenities', kind: 'keys' }],
  STOCK: [number('maxGuests', 1, 50, true), { name: 'bedType', kind: 'words' }, { name: 'features', kind: 'keys' }],
  ROUTE: [number('seats', 1, 100, true), number('luggage', 0, 200, true)],
  ACTIVITY: [number('durationMinutes', 1, 10080), number('minAge', 0, 99), { name: 'transportIncluded', kind: 'yesNo' }, { name: 'meetingPoint', kind: 'words' }],
  INQUIRY: [{ name: 'indicativePrice', kind: 'words' }, { name: 'schedule', kind: 'words' }],
};
export const VIEWS = ['sea', 'street', 'garden', 'other'];

/** The price units that make sense for each way of booking; the first is the usual one. */
export const PRICE_UNITS = {
  STOCK: ['PER_NIGHT'],
  UNIT: ['PER_NIGHT'],
  ROUTE: ['PER_VEHICLE', 'PER_TRIP'],
  ACTIVITY: ['PER_PERSON', 'PER_TICKET', 'PER_RIDE'],
  INQUIRY: ['PER_PERSON', 'PER_TRIP', 'PER_VEHICLE', 'PER_TICKET', 'PER_RIDE', 'PER_NIGHT'],
};

/** What was typed → the details the API takes: numbers as numbers, and nothing for an empty field. */
export function detailsOf(mode, typed) {
  const read = {
    number: toNumber,
    text: (value) => value?.trim() || null,
    view: (value) => value || null,
    yesNo: (value) => ({ true: true, false: false })[String(value)] ?? null,
    words: (value) => value ?? null,
    keys: (value) => value ?? [],
  };
  return Object.fromEntries(DETAILS[mode].map(({ name, kind }) => [name, read[kind](typed[name])]).filter(([, value]) => value !== null));
}
