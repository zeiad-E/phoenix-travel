import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const base = { DATABASE_URL: 'postgresql://u:p@localhost:5432/phoenix' };
const strong = 'x'.repeat(48);

describe('parseEnv', () => {
  it('empty values fall back to defaults', () => {
    const { config } = parseEnv({ ...base, BACKEND_PORT: '', DB_POOL_MAX: '' });
    expect(config.port).toBe(4000);
    expect(config.dbPoolMax).toBe(10);
  });

  it('production requires a JWT secret', () => {
    const { problems } = parseEnv({ ...base, NODE_ENV: 'production' });
    expect(problems.join('\n')).toMatch(/JWT_ACCESS_SECRET/);
  });

  it('production rejects the placeholder secret from .env.example (the repo is public)', () => {
    const { problems } = parseEnv({ ...base, NODE_ENV: 'production', JWT_ACCESS_SECRET: 'change-me-32-chars-min-change-me-32' });
    expect(problems.join('\n')).toMatch(/JWT_ACCESS_SECRET.*change-me/);
  });

  it('production accepts a real secret', () => {
    const { config, problems } = parseEnv({ ...base, NODE_ENV: 'production', JWT_ACCESS_SECRET: strong });
    expect(problems).toEqual([]);
    expect(config.isProduction).toBe(true);
  });

  it('a short secret is rejected everywhere', () => {
    const { problems } = parseEnv({ ...base, JWT_ACCESS_SECRET: 'short' });
    expect(problems.join('\n')).toMatch(/JWT_ACCESS_SECRET.*32/);
  });

  it('FRONTEND_ORIGIN is reduced to its origin, so a trailing slash cannot break CORS', () => {
    const { config } = parseEnv({ ...base, FRONTEND_ORIGIN: 'https://phoenix-travel.example/' });
    expect(config.frontendOrigin).toBe('https://phoenix-travel.example');
  });

  it('test mode uses DATABASE_URL_TEST and refuses to run without it', () => {
    expect(parseEnv({ ...base, NODE_ENV: 'test' }).problems.join('\n')).toMatch(/DATABASE_URL_TEST/);
    const { config } = parseEnv({ ...base, NODE_ENV: 'test', DATABASE_URL_TEST: 'postgresql://u:p@localhost:5432/phoenix_test' });
    expect(config.databaseUrl).toMatch(/phoenix_test$/);
  });
});
