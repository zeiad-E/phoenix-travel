import { Prisma } from '../generated/prisma/client.ts';

// Money is EGP, stored as Decimal(10,2). All price maths uses Prisma.Decimal (exact decimal
// arithmetic), never JavaScript floats: 0.1 + 0.2 is 0.30000000000000004 in floats.

// Any number, numeric string or Decimal → Decimal. Throws on anything that is not a number.
export const money = (value) => new Prisma.Decimal(value);

export const sumMoney = (values) => values.reduce((total, value) => total.plus(value), money(0));

// '1,250.00': 2 decimals, thousands grouped, Western digits (I18N-09). The currency label
// ("EGP" / "ج.م") is added by the frontend per language.
export function formatEGP(value) {
  const [whole, cents] = money(value).toFixed(2).split('.');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${cents}`;
}
