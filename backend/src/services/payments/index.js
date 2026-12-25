import { unprocessable } from '../../utils/httpError.js';
import { cashProvider } from './cash.provider.js';
import { fawryProvider } from './fawry.provider.js';
import { paymobProvider } from './paymob.provider.js';

// Every payment method the backend knows (PAY-03). A provider is:
//   code                  its PaymentMethod value
//   isConfigured(env)     true when its keys are set; keys live only in the environment (PAY-05)
//   start(booking, opts)  { type: 'none' | 'redirect' | 'reference', url?, reference? }: what the
//                         guest does next. May return a promise, so callers await it.
//   verifyWebhook(req)    { bookingReference, status: 'PAID' | 'FAILED', providerRef, amount?, raw }
//                         from req's { body, query, headers }, or throws when the signature is
//                         wrong. providerRef is the provider's own transaction id: it is how a
//                         repeated webhook is recognised. Left out when there is no webhook.
// To add a method: write its provider, list it here, and add its code to the PaymentMethod enum
// and to SUPPORTED_PAYMENT_METHODS (which lets the dashboard switch it on).
export const providers = { CASH: cashProvider, PAYMOB: paymobProvider, FAWRY: fawryProvider };

// The methods a guest can use now: switched on in Settings and with their keys in place.
export const getEnabledProviders = (settings, env = process.env) =>
  Object.values(providers).filter((provider) => settings['payments.enabled'].includes(provider.code) && provider.isConfigured(env));

export function requireEnabledProvider(code, settings, env = process.env) {
  const provider = getEnabledProviders(settings, env).find((enabled) => enabled.code === code);
  if (!provider) throw unprocessable('PAYMENT_METHOD_DISABLED', 'This payment method is not available.');
  return provider;
}
