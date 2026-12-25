import { describe, expect, it } from 'vitest';
import { toCsv } from '../../src/utils/csv.js';

const BOM = '\uFEFF';

describe('toCsv', () => {
  it('starts with a BOM, puts the header first and ends every line with CRLF', () => {
    expect(toCsv(['Name', 'Total'], [['منى', '10.00'], ['Omar', '5.50']])).toBe(`${BOM}Name,Total\r\nمنى,10.00\r\nOmar,5.50\r\n`);
  });

  it('with no rows, gives just the header', () => {
    expect(toCsv(['Name'], [])).toBe(`${BOM}Name\r\n`);
  });

  it('quotes commas, quotes and newlines', () => {
    expect(toCsv(['a'], [['Ali, Omar']])).toContain('\r\n"Ali, Omar"\r\n');
    expect(toCsv(['a'], [['the "sea" view']])).toContain('\r\n"the ""sea"" view"\r\n');
    expect(toCsv(['a'], [['two\nlines']])).toContain('\r\n"two\nlines"\r\n');
    expect(toCsv(['a'], [['two\r\nlines']])).toContain('\r\n"two\r\nlines"\r\n');
  });

  it('writes null and undefined as empty cells, and 0 as 0', () => {
    expect(toCsv(['a', 'b', 'c'], [[null, undefined, 0]])).toBe(`${BOM}a,b,c\r\n,,0\r\n`);
  });

  it.each(['=1+1', '+1+1', '-1+1', '@SUM(A1)', '\t=1+1'])('neutralises a formula: %j', (text) => {
    expect(toCsv(['a'], [[text]])).toBe(`${BOM}a\r\n'${text}\r\n`);
  });

  it('neutralises a formula that also needs quoting, inside the quotes', () => {
    expect(toCsv(['a'], [['=HYPERLINK("http://evil.example","Click")']])).toBe(
      `${BOM}a\r\n"'=HYPERLINK(""http://evil.example"",""Click"")"\r\n`,
    );
    expect(toCsv(['a'], [['\r=1+1']])).toBe(`${BOM}a\r\n"'\r'=1+1"\r\n`);
  });

  it('neutralises a formula after ";" or a line break, where Excel may start a new cell', () => {
    expect(toCsv(['a'], [["x;=cmd|'/C calc'!A0;y"]])).toBe(`${BOM}a\r\nx;'=cmd|'/C calc'!A0;y\r\n`);
    expect(toCsv(['a'], [['x; =1+1']])).toBe(`${BOM}a\r\nx;' =1+1\r\n`);
    expect(toCsv(['a'], [['x;"=HYPERLINK(A1);y']])).toBe(`${BOM}a\r\n"x;'""=HYPERLINK(A1);y"\r\n`);
    expect(toCsv(['a'], [['hello\n=1+1']])).toBe(`${BOM}a\r\n"hello\n'=1+1"\r\n`);
  });

  it('keeps every digit of a phone number, as text', () => {
    expect(toCsv(['Phone'], [['+201000000000']])).toBe(`${BOM}Phone\r\n'+201000000000\r\n`);
  });

  it('leaves the same characters alone in the middle of a cell', () => {
    expect(toCsv(['a'], [['sea-view@matrouh = 1+1']])).toBe(`${BOM}a\r\nsea-view@matrouh = 1+1\r\n`);
  });
});
