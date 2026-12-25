import { describe, expect, it } from 'vitest';
import { formatEGP, money, sumMoney } from '../../src/utils/money.js';

describe('money', () => {
  it('money avoids float error', () => {
    expect(0.1 + 0.2).not.toBe(0.3); // the problem
    expect(sumMoney([0.1, 0.2]).toFixed(2)).toBe('0.30');
    expect(money('0.1').plus('0.2').equals('0.3')).toBe(true);
  });

  it('nights × price stays exact', () => {
    expect(money('1100.10').times(7).toFixed(2)).toBe('7700.70');
  });

  it('sums an empty list to 0', () => {
    expect(sumMoney([]).toFixed(2)).toBe('0.00');
  });

  it('formatEGP groups thousands and keeps 2 decimals, Western digits', () => {
    expect(formatEGP(money('1250'))).toBe('1,250.00');
    expect(formatEGP('1234567.5')).toBe('1,234,567.50');
    expect(formatEGP(0)).toBe('0.00');
  });

  it('rejects values that are not numbers', () => {
    expect(() => money('abc')).toThrow();
  });
});
