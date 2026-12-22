import { toDateOnly } from '../utils/dates.js';
import { money } from '../utils/money.js';

// Money leaves the API as a string with 2 decimals ("1250.00"), dates as 'YYYY-MM-DD'.
export const priceOut = (value) => (value === null || value === undefined ? null : money(value).toFixed(2));
export const dateOut = (value) => (value ? toDateOnly(value) : null);
