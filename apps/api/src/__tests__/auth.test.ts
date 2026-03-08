/**
 * Auth - unit & integration tests
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { app } from '../app.js';
import { prisma } from '@camland/database';

describe('Auth API', () => {
  const testUser = {
    email: `test-auth-${Date.now()}@camland.test`,
    password: 'TestPassword123!',
    nationalId: `NID-${Date.now()}`,
    phone: '+237600000001',
    firstName: 'Test',
    lastName: 'User',
  };

  beforeAll(async () => {
    try {
      await prisma.$connect();
    } catch {
      // DB not available, tests will skip
    }
  });

  afterAll(async () => {
    try {
      await prisma.user.deleteMany({ where: { email: testUser.email } });
      await prisma.$disconnect();
    } catch {
      // ignore
    }
  });

  describe('POST /api/auth/login', () => {
    it('rejects invalid email format', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'not-an-email', password: 'x' });
      expect(res.status).toBe(400);
    });

    it('rejects missing password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'valid@example.com' });
      expect(res.status).toBe(400);
    });

    it('returns 401 for unknown user', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nonexistent@camland.test', password: 'anything' });
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 for wrong password', async () => {
      const hash = await bcrypt.hash(testUser.password, 12);
      const user = await prisma.user.create({
        data: {
          nationalId: testUser.nationalId,
          email: testUser.email,
          phone: testUser.phone,
          firstName: testUser.firstName,
          lastName: testUser.lastName,
          passwordHash: hash,
          role: 'citizen',
        },
      });
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: testUser.email, password: 'WrongPassword' });
      expect(res.status).toBe(401);
      await prisma.user.delete({ where: { id: user.id } });
    });

    it('returns token for valid credentials', async () => {
      const hash = await bcrypt.hash(testUser.password, 12);
      const user = await prisma.user.create({
        data: {
          nationalId: testUser.nationalId,
          email: testUser.email,
          phone: testUser.phone,
          firstName: testUser.firstName,
          lastName: testUser.lastName,
          passwordHash: hash,
          role: 'citizen',
        },
      });
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: testUser.email, password: testUser.password });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');
      expect(res.body).toHaveProperty('user');
      expect(res.body.user.email).toBe(testUser.email);
      expect(res.body.user.role).toBe('citizen');
      await prisma.user.delete({ where: { id: user.id } });
    });
  });

  describe('POST /api/auth/register', () => {
    it('rejects duplicate email', async () => {
      const hash = await bcrypt.hash(testUser.password, 12);
      const existing = await prisma.user.create({
        data: {
          nationalId: testUser.nationalId,
          email: testUser.email,
          phone: testUser.phone,
          firstName: testUser.firstName,
          lastName: testUser.lastName,
          passwordHash: hash,
          role: 'citizen',
        },
      });
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          ...testUser,
          nationalId: `NID2-${Date.now()}`,
        });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('already');
      await prisma.user.delete({ where: { id: existing.id } });
    });

    it('creates user and returns token for valid data', async () => {
      const uniqueEmail = `register-${Date.now()}@camland.test`;
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          nationalId: `NID-REG-${Date.now()}`,
          email: uniqueEmail,
          phone: testUser.phone,
          firstName: testUser.firstName,
          lastName: testUser.lastName,
          password: testUser.password,
        });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user.email).toBe(uniqueEmail);
      await prisma.user.deleteMany({ where: { email: uniqueEmail } });
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns 401 without token', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('returns 401 for invalid token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token');
      expect(res.status).toBe(401);
    });
  });
});
