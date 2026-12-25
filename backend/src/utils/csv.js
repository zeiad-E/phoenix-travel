// CSV files for Excel (RFC 4180: comma-separated, CRLF line ends).

// The byte order mark tells Excel the file is UTF-8; without it Arabic text comes out garbled.
const BOM = '\uFEFF';

// Excel runs a cell that starts with = + - @ (or a tab or CR before them) as a formula, and
// customers type some of the text we export. A leading apostrophe keeps the cell plain text.
// Phone numbers (+20...) get it too: without it Excel reads them as numbers and shows 2.01E+11.
// Where Windows separates lists with ";" (Arabic Egypt does), Excel splits our cells at ";" and at
// line breaks, so the text after those is treated as the start of a cell as well.
// Spaces and quotes before the sign do not stop Excel there.
const FORMULA_START = /(?<=^|[;\r\n])(?=["\s]*[=+\-@\t\r])/g;

function cell(value) {
  const text = String(value ?? '').replace(FORMULA_START, "'");
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// toCsv(['Name', 'Total'], [['Mona', '10.00']]) → the whole file as a string.
export const toCsv = (header, rows) => BOM + [header, ...rows].map((row) => `${row.map(cell).join(',')}\r\n`).join('');
