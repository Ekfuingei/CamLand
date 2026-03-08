/**
 * Parcels API - unit & integration tests
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../app.js';
import { prisma } from '@camland/database';

const JWT_SECRET = process.env.JWT_SECRET ?? 'test-secret';
const createToken = (userId: string, role: string) =>
  jwt.sign({ userId, role, email: 'test@test.com' }, JWT_SECRET, { expiresIn: '1h' });

describe('Parcels API', () => {
  let citizenToken: string;
  let citizenId: string;

  beforeAll(async () => {
    try {
      const user = await prisma.user.create({
        data: {
          nationalId: `NID-PARC-${Date.now()}`,
          email: `parcel-${Date.now()}@camland.test`,
          phone: '+237600000003',
          firstName: 'Parcel',
          lastName: 'Tester',
          role: 'citizen',
        },
      });
      citizenId = user.id;
      citizenToken = createToken(user.id, 'citizen');
    } catch {
      // DB not available
    }
  });

  afterAll(async () => {
    try {
      if (citizenId) {
        await prisma.parcel.deleteMany({ where: { ownerId: citizenId } });
        await prisma.user.delete({ where: { id: citizenId } });
      }
      await prisma.$disconnect();
    } catch {
      // ignore
    }
  });

  describe('GET /api/parcels', () => {
    it('returns paginated parcels without auth', async () => {
      const res = await request(app).get('/api/parcels');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('items');
      expect(res.body).toHaveProperty('total');
      expect(res.body).toHaveProperty('page');
      expect(Array.isArray(res.body.items)).toBe(true);
    });

    it('accepts pagination params', async () => {
      const res = await request(app).get('/api/parcels?page=1&pageSize=5');
      expect(res.status).toBe(200);
      expect(res.body.pageSize).toBeLessThanOrEqual(5);
    });
  });

  describe('POST /api/parcels', () => {
    it('returns 401 without auth', async () => {
      const res = await request(app).post('/api/parcels').send({
        ownerId: 'x',
        ownerWalletAddress: '0x0',
        geometry: { type: 'Polygon', coordinates: [[[11.5, 3.85], [11.51, 3.85], [11.51, 3.86], [11.5, 3.86], [11.5, 3.85]]] },
        areaSqm: 100,
        titleType: 'freehold',
        region: 'Centre',
        division: 'Mfoundi',
        subdivision: 'Yde1',
        arrondissement: 'Test',
        landUse: 'residential',
      });
      expect(res.status).toBe(401);
    });

    it('returns 400 for invalid geometry', async () => {
      if (!citizenToken) return;
      const res = await request(app)
        .post('/api/parcels')
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({
          ownerId: citizenId,
          ownerWalletAddress: '0x0000000000000000000000000000000000000000',
          geometry: { type: 'Invalid', coordinates: [] },
          areaSqm: 100,
          titleType: 'freehold',
          region: 'Centre',
          division: 'Mfoundi',
          subdivision: 'Yde1',
          arrondissement: 'Test',
          landUse: 'residential',
        });
      expect(res.status).toBe(400);
    });

    it('creates parcel with valid data and auth', async () => {
      if (!citizenToken || !citizenId) return;
      const res = await request(app)
        .post('/api/parcels')
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({
          ownerId: citizenId,
          ownerWalletAddress: '0x0000000000000000000000000000000000000000',
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [11.5, 3.85],
                [11.501, 3.85],
                [11.501, 3.851],
                [11.5, 3.851],
                [11.5, 3.85],
              ],
            ],
          },
          areaSqm: 500,
          titleType: 'freehold',
          region: 'Centre',
          division: 'Mfoundi',
          subdivision: 'Yde1',
          arrondissement: 'Test',
          landUse: 'residential',
        });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('parcelId');
      expect(res.body).toHaveProperty('id');
      if (res.body.id) {
        await prisma.parcel.delete({ where: { id: res.body.id } }).catch(() => {});
      }
    });
  });
});
