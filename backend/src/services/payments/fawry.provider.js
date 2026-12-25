import { HttpError } from '../../utils/httpError.js';

// Fawry: the guest pays a reference code at a Fawry outlet or in the app (PAY-02). Ready to be
// integrated once the client signs up. Docs: https://developer.fawrystaging.com

const ENV_KEYS = ['FAWRY_MERCHANT_CODE', 'FAWRY_SECURITY_KEY'];

const notImplemented = () => new HttpError(501, 'PROVIDER_NOT_IMPLEMENTED', 'Fawry payments are not available yet.');

export const fawryProvider = {
  code: 'FAWRY',
  isConfigured: (env) => ENV_KEYS.every((key) => Boolean(env[key]?.trim())),

  start() {
    // API call goes here: create the charge with FAWRY_MERCHANT_CODE, signed with
    // FAWRY_SECURITY_KEY, with booking.reference as the merchant's reference, then return
    // { type: 'reference', reference: <Fawry payment code> }.
    throw notImplemented();
  },

  verifyWebhook() {
    // Signature check goes here, before anything in the body is trusted: recompute the
    // notification's signature with FAWRY_SECURITY_KEY and compare it with the one in the body
    // using crypto.timingSafeEqual.
    throw notImplemented();
  },
};
