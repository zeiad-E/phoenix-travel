/** formatPrice('1250.00', 'en') → 'EGP 1,250'; in Arabic → '1,250 ج.م' (Western digits in both, I18N-09). */
export function formatPrice(amount, lang) {
  const number = Number(amount).toLocaleString('en-US', { maximumFractionDigits: 2 });
  return lang === 'ar' ? `${number} ج.م` : `EGP ${number}`;
}

/** A WhatsApp chat link with the message already typed. */
export const whatsappLink = (phone, message) => `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;

/** fill('from {price}', { price: 'EGP 150' }) → 'from EGP 150' */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);

/** Picks the right form of a counted word: Arabic has more than two. plural({ one, other }, 3, 'en') */
export function plural(forms, n, lang, values) {
  const form = forms[new Intl.PluralRules(lang).select(n)] ?? forms.other;
  return fill(form, { n, ...values });
}

/** formatDate('2027-06-01', 'en') → '1 June 2027'. Dates are plain days, so no time zone can move them. */
export const formatDate = (date, lang, options = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

/** formatTime('19:00', 'en') → '7:00 pm' */
export const formatTime = (time, lang) =>
  new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(new Date(`2000-01-01T${time}:00Z`));

/** A moment in Matrouh's own time: '26 December, 4:30 pm'. */
export const formatMoment = (iso, lang) =>
  new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Africa/Cairo',
  }).format(new Date(iso));
