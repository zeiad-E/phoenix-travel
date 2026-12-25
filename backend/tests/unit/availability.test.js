import { describe, expect, it } from 'vitest';
import { nightlyAvailability, remainingPlaces } from '../../src/utils/availability.js';

const day = (value) => new Date(`${value}T00:00:00Z`);
const room = (overrides = {}) => ({ stockQuantity: 5, availableFrom: null, availableTo: null, capacity: null, priceUnit: 'PER_NIGHT', ...overrides });
const stay = (start, end, quantity = 1) => ({ startDate: day(start), endDate: end && day(end), quantity });
const range = { from: '2027-08-08', to: '2027-08-11' };
const counts = (item, bookings, blocks = [], r = range) => nightlyAvailability(item, r, { bookings, blocks }).map((night) => night.available);

describe('nightly availability', () => {
  it('stock 5 with 3 booked leaves 2', () => {
    expect(counts(room(), [stay('2027-08-08', '2027-08-11', 2), stay('2027-08-08', '2027-08-11', 1)])).toEqual([2, 2, 2]);
  });

  it('checkout day is free for next checkin', () => {
    const apartment = room({ stockQuantity: 1 });
    expect(counts(apartment, [stay('2027-08-06', '2027-08-08')])).toEqual([1, 1, 1]);
    expect(counts(apartment, [stay('2027-08-08', '2027-08-10')])).toEqual([0, 0, 1]);
  });

  it('outside availableFrom/To → 0', () => {
    const season = room({ availableFrom: day('2027-08-09'), availableTo: day('2027-08-10') });
    expect(counts(season, [])).toEqual([0, 5, 0]);
  });

  it('block reduces stock', () => {
    expect(counts(room(), [stay('2027-08-08', '2027-08-09')], [stay('2027-08-08', '2027-08-10', 4)])).toEqual([0, 1, 5]);
  });

  it('never goes below zero', () => {
    expect(counts(room({ stockQuantity: 1 }), [], [stay('2027-08-08', '2027-08-11', 3)])).toEqual([0, 0, 0]);
  });
});

describe('places left on an activity', () => {
  const trip = room({ capacity: 10, priceUnit: 'PER_PERSON' });
  const party = (adults, children, timeSlotId = null, quantity = 1) => ({ startDate: day('2027-08-08'), endDate: null, adults, children, quantity, timeSlotId });

  it('activity capacity counts adults+children per slot', () => {
    const bookings = [party(2, 1, 'sunset'), party(4, 0, 'sunset'), party(5, 0, 'noon')];
    expect(remainingPlaces(trip, { date: '2027-08-08', timeSlotId: 'sunset' }, bookings)).toBe(3);
    expect(remainingPlaces(trip, { date: '2027-08-08', timeSlotId: 'noon' }, bookings)).toBe(5);
    expect(remainingPlaces(trip, { date: '2027-08-09', timeSlotId: 'noon' }, bookings)).toBe(10);
  });

  it('a booking made before the trip had time slots counts in every slot', () => {
    expect(remainingPlaces(trip, { date: '2027-08-08', timeSlotId: 'noon' }, [party(4, 0), party(1, 0, 'noon'), party(2, 0, 'sunset')])).toBe(5);
  });

  it('counts rides, not people, when sold per ride', () => {
    expect(remainingPlaces({ ...trip, priceUnit: 'PER_RIDE' }, { date: '2027-08-08', timeSlotId: null }, [party(4, 0, null, 2)])).toBe(8);
  });

  it('no capacity means unlimited (null), except out of season', () => {
    const open = { ...trip, capacity: null, availableTo: day('2027-08-09') };
    expect(remainingPlaces(open, { date: '2027-08-08', timeSlotId: null }, [])).toBeNull();
    expect(remainingPlaces(open, { date: '2027-08-09', timeSlotId: null }, [])).toBe(0);
  });
});
