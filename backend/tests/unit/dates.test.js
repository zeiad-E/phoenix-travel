import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, cairoToday, eachNight, isDateOnly, nightsBetween, parseDateOnly, rangesOverlap, toDateOnly } from '../../src/utils/dates.js';

afterEach(() => vi.useRealTimers());

describe('cairoToday', () => {
  it('cairoToday at 23:30 Cairo', () => {
    vi.useFakeTimers();
    // Cairo is UTC+3 in summer: 20:30Z is 23:30 the same day, 21:30Z is 00:30 the next day.
    vi.setSystemTime(new Date('2027-07-01T20:30:00Z'));
    expect(cairoToday()).toBe('2027-07-01');
    vi.setSystemTime(new Date('2027-07-01T21:30:00Z'));
    expect(cairoToday()).toBe('2027-07-02');
  });

  it('uses UTC+2 in winter', () => {
    expect(cairoToday(new Date('2027-01-15T21:59:00Z'))).toBe('2027-01-15');
    expect(cairoToday(new Date('2027-01-15T22:00:00Z'))).toBe('2027-01-16');
  });
});

describe('date-only values', () => {
  it('parseDateOnly gives UTC midnight, the form @db.Date uses', () => {
    expect(parseDateOnly('2027-08-08').toISOString()).toBe('2027-08-08T00:00:00.000Z');
  });

  it('rejects malformed and impossible dates', () => {
    for (const bad of ['2027-02-30', '2027-13-01', '27-08-08', '2027-8-8', '', null]) {
      expect(isDateOnly(bad)).toBe(false);
      expect(() => parseDateOnly(bad)).toThrow(RangeError);
    }
  });

  it('toDateOnly turns a DB date back into YYYY-MM-DD', () => {
    expect(toDateOnly(new Date('2027-08-08T00:00:00Z'))).toBe('2027-08-08');
    expect(toDateOnly('2027-08-08')).toBe('2027-08-08');
  });

  it('addDays crosses months and years', () => {
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });
});

describe('nights and ranges (half-open [start, end))', () => {
  it("eachNight('2027-08-08','2027-08-10') → ['2027-08-08','2027-08-09']", () => {
    expect(eachNight('2027-08-08', '2027-08-10')).toEqual(['2027-08-08', '2027-08-09']);
  });

  it('nightsBetween counts nights, and an empty or reversed range has none', () => {
    expect(nightsBetween('2027-08-08', '2027-08-10')).toBe(2);
    expect(nightsBetween('2027-08-10', '2027-08-10')).toBe(0);
    expect(eachNight('2027-08-10', '2027-08-08')).toEqual([]);
  });

  it('counts nights correctly across the Cairo DST switch', () => {
    expect(nightsBetween('2027-04-29', '2027-05-02')).toBe(3);
  });

  it('checkout day is free for next checkin', () => {
    expect(rangesOverlap('2027-08-08', '2027-08-10', '2027-08-10', '2027-08-12')).toBe(false);
  });

  it('overlapping stays conflict', () => {
    expect(rangesOverlap('2027-08-08', '2027-08-10', '2027-08-09', '2027-08-12')).toBe(true);
    expect(rangesOverlap('2027-08-01', '2027-08-31', '2027-08-10', '2027-08-11')).toBe(true);
  });

  it('accepts Date values from the database', () => {
    expect(rangesOverlap(parseDateOnly('2027-08-08'), parseDateOnly('2027-08-10'), '2027-08-09', '2027-08-11')).toBe(true);
  });
});
