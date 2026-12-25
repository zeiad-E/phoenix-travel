import { describe, expect, it } from 'vitest';
import { getEnabledProviders, providers, requireEnabledProvider } from '../../src/services/payments/index.js';
import { SETTINGS } from '../../src/validators/settings.validators.js';

const DEFAULTS = { 'payments.enabled': SETTINGS['payments.enabled'].default };
const ALL = { 'payments.enabled': ['CASH', 'PAYMOB', 'FAWRY'] };
const PAYMOB_ENV = { PAYMOB_API_KEY: 'test-key', PAYMOB_INTEGRATION_ID: '1', PAYMOB_HMAC_SECRET: 'test-hmac' };
const FAWRY_ENV = { FAWRY_MERCHANT_CODE: 'test-code', FAWRY_SECURITY_KEY: 'test-key' };

const codes = (settings, env) => getEnabledProviders(settings, env).map((provider) => provider.code);

describe('enabled payment providers', () => {
  it('only CASH enabled by default', () => {
    expect(codes(DEFAULTS, {})).toEqual(['CASH']);
    expect(codes(DEFAULTS, { ...PAYMOB_ENV, ...FAWRY_ENV })).toEqual(['CASH']);
  });

  it('PAYMOB without keys not enabled even if in settings', () => {
    expect(codes(ALL, {})).toEqual(['CASH']);
    expect(codes(ALL, { ...PAYMOB_ENV, PAYMOB_HMAC_SECRET: '' })).toEqual(['CASH']);
    expect(codes(ALL, { ...PAYMOB_ENV, PAYMOB_HMAC_SECRET: '  ' })).toEqual(['CASH']);
  });

  it('a provider is enabled once it is in settings and has every key', () => {
    expect(codes(ALL, PAYMOB_ENV)).toEqual(['CASH', 'PAYMOB']);
    expect(codes(ALL, FAWRY_ENV)).toEqual(['CASH', 'FAWRY']);
  });
});

describe('requireEnabledProvider', () => {
  it('returns the provider when it is enabled', () => {
    expect(requireEnabledProvider('CASH', DEFAULTS, {})).toBe(providers.CASH);
  });

  it('PAYMENT_METHOD_DISABLED for a method that is off, not configured or unknown', () => {
    const disabled = expect.objectContaining({ status: 422, code: 'PAYMENT_METHOD_DISABLED' });
    expect(() => requireEnabledProvider('PAYMOB', DEFAULTS, PAYMOB_ENV)).toThrow(disabled);
    expect(() => requireEnabledProvider('PAYMOB', ALL, {})).toThrow(disabled);
    expect(() => requireEnabledProvider('CASH', { 'payments.enabled': ['PAYMOB'] }, PAYMOB_ENV)).toThrow(disabled);
    expect(() => requireEnabledProvider('BITCOIN', ALL, {})).toThrow(disabled);
  });
});

describe('providers', () => {
  it('cash needs no keys, no online step and has no webhook', () => {
    expect(providers.CASH.isConfigured({})).toBe(true);
    expect(providers.CASH.start({})).toEqual({ type: 'none' });
    expect(providers.CASH.verifyWebhook).toBeUndefined();
  });

  it.each(['PAYMOB', 'FAWRY'])('%s answers 501 PROVIDER_NOT_IMPLEMENTED until it is integrated', (code) => {
    const notImplemented = expect.objectContaining({ status: 501, code: 'PROVIDER_NOT_IMPLEMENTED' });
    expect(() => providers[code].start({})).toThrow(notImplemented);
    expect(() => providers[code].verifyWebhook({})).toThrow(notImplemented);
  });
});
