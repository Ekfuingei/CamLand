/**
 * E2E - API health and root
 */
import { test, expect } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

test.describe('API E2E', () => {
  test('GET / returns API info', async ({ request }) => {
    const res = await request.get(`${API_URL}/`);
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body.name).toBe('CamLand API');
  });

  test('GET /api/health returns status', async ({ request }) => {
    const res = await request.get(`${API_URL}/api/health`);
    expect(res.status()).toBeLessThanOrEqual(503);
    const body = await res.json();
    expect(body).toHaveProperty('status');
    expect(body).toHaveProperty('database');
  });

  test('POST /api/auth/login without body returns 400', async ({ request }) => {
    const res = await request.post(`${API_URL}/api/auth/login`, {
      data: {},
      failOnStatusCode: false,
    });
    expect(res.status()).toBe(400);
  });
});
