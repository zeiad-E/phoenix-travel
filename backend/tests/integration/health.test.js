import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../setup/db.js';

const app = createApp();

afterAll(() => prisma.$disconnect());

describe('GET /api/v1/health', () => {
  it('reports the API and the database as ok', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'ok' });
  });

  it('db session is UTC', async () => {
    const [row] = await prisma.$queryRaw`SELECT current_setting('TimeZone') AS tz`;
    expect(row.tz).toBe('UTC');
  });

  it('uses the test database, never the development one', async () => {
    const [row] = await prisma.$queryRaw`SELECT current_database() AS db`;
    expect(row.db).toMatch(/_test$/);
  });
});
