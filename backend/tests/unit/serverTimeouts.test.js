import { describe, expect, it } from 'vitest';
import { MAX_VIDEO_UPLOAD_BYTES, SERVER_TIMEOUTS } from '../../src/config/constants.js';

describe('server timeouts', () => {
  it('headers must arrive quickly (slow-header attacks), well before the whole request times out', () => {
    expect(SERVER_TIMEOUTS.headersTimeout).toBeLessThanOrEqual(30_000);
    expect(SERVER_TIMEOUTS.headersTimeout).toBeLessThan(SERVER_TIMEOUTS.requestTimeout);
  });

  it('a 100 MB video upload on a slow 2 Mbit/s connection still fits in the request timeout', () => {
    const seconds = (MAX_VIDEO_UPLOAD_BYTES * 8) / 2_000_000;
    expect(SERVER_TIMEOUTS.requestTimeout).toBeGreaterThan(seconds * 1000);
  });

  it('idle keep-alive connections outlive a typical 60 s proxy timeout', () => {
    expect(SERVER_TIMEOUTS.keepAliveTimeout).toBeGreaterThan(60_000);
  });
});
