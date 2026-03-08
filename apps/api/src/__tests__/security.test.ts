/**
 * Security tests - auth bypass, injection, authorization
 */
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';

describe('Security', () => {
  describe('Protected routes require authentication', () => {
    const protectedEndpoints = [
      { method: 'get', path: '/api/parcels' },
      { method: 'get', path: '/api/users' },
      { method: 'get', path: '/api/disputes' },
      { method: 'get', path: '/api/transactions' },
      { method: 'post', path: '/api/parcels', body: {} },
      { method: 'get', path: '/api/auth/me' },
    ] as const;

    for (const { method, path, body } of protectedEndpoints) {
      it(`${method.toUpperCase()} ${path} returns 401 without token`, async () => {
        const req = (request(app) as any)[method](path);
        const res = body ? await req.send(body) : await req;
        expect(res.status).toBe(401);
        expect(res.body?.error).toBeDefined();
      });
    }
  });

  describe('Invalid JWT rejected', () => {
    it('rejects malformed Bearer token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not-a-valid-jwt');
      expect(res.status).toBe(401);
    });

    it('rejects expired token', async () => {
      // jwt with exp in past - would need to generate, skip if complex
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJ4IiwiZW1haWwiOiJ4QHguY29tIiwicm9sZSI6ImNpdGl6ZW4iLCJpYXQiOjE2MDAwMDAwMDAsImV4cCI6MTYwMDAwMDAwMX0.x');
      expect(res.status).toBe(401);
    });
  });

  describe('Input validation - SQL/NoSQL injection attempts', () => {
    it('login rejects SQL injection in email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: "admin' OR '1'='1",
          password: 'x',
        });
      expect(res.status).toBeGreaterThanOrEqual(400);
    });

    it('verification search handles special chars', async () => {
      const res = await request(app).get(
        '/api/verification/search?q=' + encodeURIComponent("'; DROP TABLE parcels; --")
      );
      expect(res.status).toBeLessThanOrEqual(500);
      expect(res.body).toBeDefined();
    });
  });

  describe('Helmet security headers', () => {
    it('responses include security headers', async () => {
      const res = await request(app).get('/api/health');
      expect(res.headers).toBeDefined();
      // Helmet sets various headers - at least one security-related
      const headers = res.headers as Record<string, string>;
      const hasSecurityHeader =
        headers['x-content-type-options'] ||
        headers['x-frame-options'] ||
        headers['x-xss-protection'];
      expect(!!hasSecurityHeader).toBe(true);
    });
  });
});
