import { describe, expect, it } from 'vitest';
import { quote } from '../../src/services/pricing.service.js';

const day = (value) => new Date(`${value}T00:00:00Z`);
const item = (bookingMode, overrides = {}) => ({
  basePrice: '500.00',
  childPrice: null,
  priceUnit: 'PER_NIGHT',
  minNights: 1,
  details: { maxGuests: 4 },
  depositType: null,
  depositValue: null,
  priceRules: [],
  routes: [],
  timeSlots: [],
  category: { bookingMode, depositType: 'NONE', depositValue: null },
  ...overrides,
});
const input = (overrides = {}) => ({ startDate: '2027-08-08', endDate: null, quantity: 1, adults: 1, children: 0, ...overrides });
const codeOf = (work) => {
  try {
    work();
  } catch (err) {
    return [err.status, err.code];
  }
  return null;
};

describe('nightly prices', () => {
  const august = { startDate: day('2027-08-01'), endDate: day('2027-09-01'), price: '1100.00' };

  it('Aug price rule applies only to Aug nights', () => {
    const result = quote(item('UNIT', { basePrice: '600.00', priceRules: [august] }), input({ startDate: '2027-07-30', endDate: '2027-08-02' }));
    expect(result.lines).toMatchObject([
      { labelKey: 'nights', startDate: '2027-07-30', endDate: '2027-08-01', nights: 2, unitPrice: '600.00', amount: '1200.00' },
      { labelKey: 'nights', startDate: '2027-08-01', endDate: '2027-08-02', nights: 1, unitPrice: '1100.00', amount: '1100.00' },
    ]);
    expect(result).toMatchObject({ total: '2300.00', deposit: '0.00', currency: 'EGP' });
  });

  it('3 nights × 2 rooms', () => {
    const result = quote(item('STOCK'), input({ endDate: '2027-08-11', quantity: 2 }));
    expect(result.lines).toMatchObject([{ nights: 3, quantity: 2, unitPrice: '500.00', amount: '3000.00' }]);
    expect(result.total).toBe('3000.00');
  });

  it('MIN_NIGHTS', () => {
    expect(codeOf(() => quote(item('UNIT', { minNights: 3 }), input({ endDate: '2027-08-10' })))).toEqual([422, 'MIN_NIGHTS']);
    expect(codeOf(() => quote(item('UNIT', { minNights: 3 }), input({ endDate: '2027-08-11' })))).toBeNull();
  });

  it('TOO_MANY_GUESTS counts every room', () => {
    const party = { endDate: '2027-08-09', adults: 4, children: 1 };
    expect(codeOf(() => quote(item('STOCK'), input(party)))).toEqual([422, 'TOO_MANY_GUESTS']);
    expect(codeOf(() => quote(item('STOCK'), input({ ...party, quantity: 2 })))).toBeNull();
  });
});

describe('activities', () => {
  it('safari 2 adults 1 child', () => {
    const safari = item('ACTIVITY', { basePrice: '900.00', childPrice: '600.00', priceUnit: 'PER_PERSON' });
    const result = quote(safari, input({ adults: 2, children: 1 }));
    expect(result.lines).toMatchObject([
      { labelKey: 'adults', quantity: 2, unitPrice: '900.00', amount: '1800.00' },
      { labelKey: 'children', quantity: 1, unitPrice: '600.00', amount: '600.00' },
    ]);
    expect(result.total).toBe('2400.00');
  });

  it('aqua park adult and child tickets', () => {
    const park = item('ACTIVITY', { basePrice: '350.00', priceUnit: 'PER_TICKET' }); // no child price: children pay the adult price
    const result = quote(park, input({ adults: 2, children: 2 }));
    expect(result.lines.map((line) => [line.labelKey, line.amount])).toEqual([['adultTickets', '700.00'], ['childTickets', '700.00']]);
    expect(result.total).toBe('1400.00');
  });

  it('rides are priced per ride', () => {
    expect(quote(item('ACTIVITY', { basePrice: '250.00', priceUnit: 'PER_RIDE' }), input({ quantity: 3, adults: 2 })).total).toBe('750.00');
  });
});

describe('routes', () => {
  const taxi = item('ROUTE', {
    basePrice: null,
    priceUnit: 'PER_VEHICLE',
    details: { seats: 4, luggage: 2 },
    routes: [{ id: 'beach', price: '150.00', roundTripPrice: '270.00' }, { id: 'airport', price: '1800.00', roundTripPrice: null }],
  });

  it('round trip price', () => {
    expect(quote(taxi, input({ routeId: 'beach', roundTrip: false })).lines).toMatchObject([{ labelKey: 'oneWay', amount: '150.00' }]);
    expect(quote(taxi, input({ routeId: 'beach', roundTrip: true, quantity: 2 })).lines).toMatchObject([{ labelKey: 'roundTrip', unitPrice: '270.00', amount: '540.00' }]);
    expect(codeOf(() => quote(taxi, input({ routeId: 'airport', roundTrip: true })))).toEqual([422, 'NO_ROUND_TRIP']);
  });

  it('passengers must fit the seats', () => {
    expect(codeOf(() => quote(taxi, input({ routeId: 'beach', adults: 5 })))).toEqual([422, 'TOO_MANY_GUESTS']);
  });
});

describe('deposits', () => {
  const nights = input({ endDate: '2027-08-09' });

  it('percent deposit rounding', () => {
    const apartment = item('UNIT', { basePrice: '333.33', depositType: 'PERCENT', depositValue: '12.50' });
    expect(quote(apartment, nights).deposit).toBe('41.67'); // 41.66625
  });

  it('fixed deposit capped at total', () => {
    expect(quote(item('UNIT', { basePrice: '300.00', depositType: 'FIXED', depositValue: '500.00' }), nights).deposit).toBe('300.00');
  });

  it("the item's own deposit wins over its category's", () => {
    const category = { bookingMode: 'UNIT', depositType: 'FIXED', depositValue: '200.00' };
    expect(quote(item('UNIT', { category }), nights).deposit).toBe('200.00');
    expect(quote(item('UNIT', { category, depositType: 'NONE' }), nights).deposit).toBe('0.00');
  });
});
