import { localize } from '../utils/localized.js';

// Drops keys whose value is empty, so the site never shows a blank field or a dead link (CNT-04).
const withoutEmpty = (object) =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== '' && value !== null && value !== undefined));

// What the public site needs from the settings, in the visitor's language.
export function publicSettingsView(settings, lang) {
  return {
    brand: withoutEmpty({ name: localize(settings['brand.name'], lang) }),
    contact: withoutEmpty({
      phone: settings['contact.phone'],
      whatsapp: settings['contact.whatsapp'],
      email: settings['contact.email'],
      address: localize(settings['contact.address'], lang),
      map: settings['contact.map'],
      hours: localize(settings['contact.hours'], lang),
    }),
    social: withoutEmpty(settings.social ?? {}),
    booking: { holdHours: settings['booking.holdHours'] },
    payments: { methods: settings['payments.enabled'] },
  };
}

// The dashboard edits the raw values, every language included.
export const adminSettingsView = (settings) => ({ settings });
