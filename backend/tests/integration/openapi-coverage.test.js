import { readFileSync } from 'node:fs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { createApp } from '../../src/app.js';
import { API_PREFIX } from '../../src/config/constants.js';
import { listRoutes } from '../../src/routes/index.js';

const spec = parse(readFileSync(new URL('../../docs/openapi.yaml', import.meta.url), 'utf8'));

// Express '/items/:id' under /api/v1 → OpenAPI '/items/{id}' (the server URL holds /api/v1).
const toOpenApiPath = (path) => path.slice(API_PREFIX.length).replace(/:(\w+)/g, '{$1}');

const served = listRoutes().map(({ method, path }) => `${method} ${toOpenApiPath(path)}`);
const documented = Object.entries(spec.paths).flatMap(([path, ops]) =>
  Object.keys(ops)
    .filter((key) => ['get', 'post', 'put', 'patch', 'delete'].includes(key))
    .map((method) => `${method.toUpperCase()} ${path}`),
);

describe('OpenAPI coverage', () => {
  it('the spec is OpenAPI 3.1 and points at /api/v1', () => {
    expect(spec.openapi).toMatch(/^3\.1\./);
    expect(spec.servers.map((s) => s.url)).toContain(API_PREFIX);
  });

  it('every served route is documented', () => {
    expect(served.length).toBeGreaterThan(0);
    expect(served.filter((route) => !documented.includes(route))).toEqual([]);
  });

  it('every documented route is served (no stale docs)', () => {
    expect(documented.filter((route) => !served.includes(route))).toEqual([]);
  });
});

describe('docs endpoints', () => {
  const app = createApp();

  it('GET /api/docs/openapi.yaml returns the raw spec', async () => {
    const res = await request(app).get('/api/docs/openapi.yaml');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/yaml/);
    expect(res.text).toContain('openapi: 3.1');
  });

  it('GET /api/docs/ serves Swagger UI', async () => {
    const res = await request(app).get('/api/docs/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('swagger-ui');
  });
});
