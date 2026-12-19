import { describe, expect, it } from 'vitest';
import { SLUG_PATTERN, slugify } from '../../src/utils/slug.js';

describe('slugify', () => {
  it('lowercases and joins words with dashes', () => {
    expect(slugify('Panorama Beach 502')).toBe('panorama-beach-502');
    expect(slugify('  Wawa Land -- Aqua Park!  ')).toBe('wawa-land-aqua-park');
  });

  it('strips accents', () => {
    expect(slugify('Café Côte')).toBe('cafe-cote');
  });

  it('gives an empty string for text with no Latin letters (the admin then types the slug)', () => {
    expect(slugify('سفاري')).toBe('');
  });

  it('caps the length without a trailing dash', () => {
    const slug = slugify('word '.repeat(40));
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug).toMatch(SLUG_PATTERN);
  });
});
