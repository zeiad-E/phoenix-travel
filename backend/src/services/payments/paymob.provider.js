import { HttpError } from '../../utils/httpError.js';

// Paymob: cards and wallets (PAY-02). Ready to be integrated once the client signs up.
// Docs: https://developers.paymob.com/paymob-docs

const ENV_KEYS = ['PAYMOB_API_KEY', 'PAYMOB_INTEGRATION_ID', 'PAYMOB_HMAC_SECRET'];

const notImplemented = () => new HttpError(501, 'PROVIDER_NOT_IMPLEMENTED', 'Paymob payments are not available yet.');

export const paymobProvider = {
  code: 'PAYMOB',
  isConfigured: (env) => ENV_KEYS.every((key) => Boolean(env[key]?.trim())),

  start() {
    // API call goes here: create the payment with PAYMOB_API_KEY and PAYMOB_INTEGRATION_ID, with
    // booking.reference as the merchant's order reference, then return
    // { type: 'redirect', url: <Paymob checkout page> }.
    throw notImplemented();
  },

  verifyWebhook() {
    // HMAC check goes here, before anything in the body is trusted: compute it with
    // PAYMOB_HMAC_SECRET and compare it with ?hmac using crypto.timingSafeEqual.
    // https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/hmac/hmac-transaction-callback
    // Paymob counts in piastres: divide by 100 (utils/money.js) for `amount`.
    throw notImplemented();
  },
};
