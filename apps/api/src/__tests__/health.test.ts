/**
 * Health check - integration test (requires DB)
 */
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';

describe('Health API', () => {
  it('GET /api/health returns status and database state', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBeLessThanOrEqual(503);
    expect(res.body).toHaveProperty('status');
    expect(res.body).toHaveProperty('database');
    expect(res.body).toHaveProperty('timestamp');
    if (res.body.database === 'connected') {
      expect(res.status).toBe(200);
    } else {
      expect(res.status).toBe(503);
    }
  });
});
