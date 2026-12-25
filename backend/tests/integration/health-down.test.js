import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';

vi.mock('../../src/models/health.model.js', () => ({
  pingDatabase: async () => {
    throw new Error('connect ECONNREFUSED');
  },
}));

describe('GET /api/v1/health with the database down', () => {
  it('answers 503 with db: down and no internal details', async () => {
    const res = await request(createApp()).get('/api/v1/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'error', db: 'down' });
  });
});
