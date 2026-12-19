import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorHandler } from '../../src/middlewares/errors.js';
import { lang } from '../../src/middlewares/lang.js';
import { requestContext } from '../../src/middlewares/requestContext.js';
import { validate } from '../../src/middlewares/validate.js';
import { HttpError } from '../../src/utils/httpError.js';

// A tiny app with one route, wrapped in the real request-id and error middlewares.
function appWith(...handlers) {
  const app = express();
  app.use(express.json());
  app.use(requestContext());
  app.post('/t', ...handlers);
  app.get('/t', ...handlers);
  app.use(errorHandler({ exposeStack: false }));
  return app;
}

describe('errorHandler', () => {
  it('HttpError(409, "X") → 409 { error: { code: "X" } }', async () => {
    const app = appWith(() => {
      throw new HttpError(409, 'X', 'Conflict here', { field: 'a' });
    });
    const res = await request(app).get('/t');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { code: 'X', message: 'Conflict here', details: { field: 'a' } } });
  });

  it('errors thrown in async handlers reach it too', async () => {
    const app = appWith(async () => {
      throw new HttpError(422, 'ASYNC_RULE');
    });
    const res = await request(app).get('/t');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('ASYNC_RULE');
  });

  it('an unexpected error → 500 INTERNAL_ERROR with a request id and no stack trace', async () => {
    const app = appWith(() => {
      throw new Error('secret internal detail');
    });
    const res = await request(app).get('/t');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
    expect(JSON.stringify(res.body)).not.toMatch(/secret internal detail|at .*\.js/);
  });
});

describe('errorHandler: client errors from Express and body-parser', () => {
  it('a malformed percent-encoded path parameter → 400, not a 500 "bug"', async () => {
    const app = express();
    app.use(requestContext());
    app.get('/x/:id', (_req, res) => res.json({}));
    app.use(errorHandler());
    const res = await request(app).get('/x/%E0%A4%A');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('a body that does not match its Content-Encoding → 400, not 500', async () => {
    const app = appWith((_req, res) => res.json({}));
    const res = await request(app).post('/t').set('Content-Type', 'application/json').set('Content-Encoding', 'gzip').send('not gzip');
    expect(res.status).toBe(400);
  });
});

describe('errorHandler: Prisma safety net', () => {
  it('a unique-constraint race (P2002) → 409 ALREADY_EXISTS, not 500', async () => {
    const app = appWith(() => {
      throw Object.assign(new Error('Unique constraint failed'), { name: 'PrismaClientKnownRequestError', code: 'P2002' });
    });
    const res = await request(app).get('/t');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_EXISTS');
  });
});

describe('validate', () => {
  const schema = { body: z.object({ name: z.string().min(2), age: z.coerce.number().int() }) };

  it('puts parsed values on req.valid', async () => {
    const app = appWith(validate(schema), (req, res) => res.json(req.valid.body));
    const res = await request(app).post('/t').send({ name: 'Ali', age: '30', extra: 'dropped' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ name: 'Ali', age: 30 });
  });

  it('bad input → 400 VALIDATION_FAILED with field details', async () => {
    const app = appWith(validate(schema), (_req, res) => res.json({}));
    const res = await request(app).post('/t').send({ name: 'A' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.map((d) => d.path).sort()).toEqual(['body.age', 'body.name']);
  });
});

describe('lang', () => {
  const app = appWith(lang(), (req, res) => res.json({ lang: req.lang }));

  it('?lang=ar wins', async () => {
    const res = await request(app).get('/t?lang=ar').set('Accept-Language', 'en');
    expect(res.body.lang).toBe('ar');
    expect(res.headers['content-language']).toBe('ar');
  });

  it('falls back to Accept-Language, honouring q-values and region tags', async () => {
    const res = await request(app).get('/t').set('Accept-Language', 'fr;q=1, ar-EG;q=0.9, en;q=0.5');
    expect(res.body.lang).toBe('ar');
    expect(res.headers.vary).toMatch(/Accept-Language/);
  });

  it('unsupported languages fall back to en', async () => {
    const res = await request(app).get('/t?lang=fr').set('Accept-Language', 'de');
    expect(res.body.lang).toBe('en');
  });

  it('a repeated ?lang (array) is ignored instead of crashing', async () => {
    const res = await request(app).get('/t?lang=ar&lang=en');
    expect(res.status).toBe(200);
    expect(res.body.lang).toBe('en');
  });
});
