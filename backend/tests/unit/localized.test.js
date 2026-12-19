import { describe, expect, it } from 'vitest';
import { localize, localizedSchema } from '../../src/utils/localized.js';

describe('localize', () => {
  it('returns the requested language', () => {
    expect(localize({ en: 'Safari', ar: 'سفاري' }, 'ar')).toBe('سفاري');
  });

  it('localize falls back to en', () => {
    expect(localize({ en: 'Safari', ar: '' }, 'ar')).toBe('Safari');
    expect(localize({ en: 'Safari', ar: '   ' }, 'ar')).toBe('Safari');
  });

  it('localize returns first non-empty when en missing', () => {
    expect(localize({ fr: '', ar: 'سفاري' }, 'en')).toBe('سفاري');
  });

  it('never returns undefined, whatever it is given', () => {
    expect(localize({}, 'ar')).toBe('');
    expect(localize(null, 'ar')).toBe('');
    expect(localize('plain', 'ar')).toBe('');
    expect(localize({ en: 5 }, 'en')).toBe('');
  });
});

describe('localizedSchema', () => {
  const schema = localizedSchema();

  it('requires every supported language, trimmed', () => {
    expect(schema.parse({ en: ' Safari ', ar: 'سفاري' })).toEqual({ en: 'Safari', ar: 'سفاري' });
    expect(schema.safeParse({ en: 'Safari', ar: '  ' }).success).toBe(false);
    expect(schema.safeParse({ en: 'Safari' }).success).toBe(false);
  });

  it('drops unknown language keys', () => {
    expect(schema.parse({ en: 'a', ar: 'ب', xx: 'junk' })).toEqual({ en: 'a', ar: 'ب' });
  });

  it('can make every language optional (e.g. an optional subtitle)', () => {
    expect(localizedSchema([]).parse({ en: 'Only English' })).toEqual({ en: 'Only English' });
  });

  it('caps the length', () => {
    expect(localizedSchema(['en'], { max: 5 }).safeParse({ en: 'too long' }).success).toBe(false);
  });
});
