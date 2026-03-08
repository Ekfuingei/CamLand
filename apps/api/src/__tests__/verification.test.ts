/**
 * Public verification - integration tests
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '@camland/database';

describe('Verification API', () => {
  let testParcelId: string;
  let testUserId: string;

  beforeAll(async () => {
    try {
      const user = await prisma.user.create({
        data: {
          nationalId: `NID-VER-${Date.now()}`,
          email: `ver-${Date.now()}@camland.test`,
          phone: '+237600000002',
          firstName: 'Verify',
          lastName: 'Owner',
          role: 'citizen',
        },
      });
      testUserId = user.id;

      const parcel = await prisma.parcel.create({
        data: {
          parcelId: `CM-CEN-YDE-VER-${Date.now()}`,
          ownerId: user.id,
          ownerWalletAddress: '0x0000000000000000000000000000000000000000',
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [11.5, 3.85],
                [11.51, 3.85],
                [11.51, 3.86],
                [11.5, 3.86],
                [11.5, 3.85],
              ],
            ],
          },
          geometryHash: 'test-hash',
          areaSqm: 1000,
          titleType: 'freehold',
          region: 'Centre',
          division: 'Mfoundi',
          subdivision: 'Yaoundé 1er',
          arrondissement: 'Test',
          landUse: 'residential',
        },
      });
      testParcelId = parcel.parcelId;
    } catch {
      // DB not available
    }
  });

  afterAll(async () => {
    try {
      if (testParcelId) {
        await prisma.parcel.deleteMany({ where: { parcelId: testParcelId } });
      }
      if (testUserId) {
        await prisma.user.delete({ where: { id: testUserId } });
      }
      await prisma.$disconnect();
    } catch {
      // ignore
    }
  });

  describe('GET /api/verification/parcel/:id', () => {
    it('returns 404 for unknown parcel', async () => {
      const res = await request(app).get('/api/verification/parcel/UNKNOWN-PARCEL-999');
      expect(res.status).toBe(404);
    });

    it('returns parcel details for valid ID', async () => {
      if (!testParcelId) return;
      const res = await request(app).get(`/api/verification/parcel/${testParcelId}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('parcel');
      expect(res.body.parcel.parcelId).toBe(testParcelId);
      expect(res.body.parcel).toHaveProperty('ownerName');
      expect(res.body.parcel).toHaveProperty('status');
    });
  });

  describe('GET /api/verification/search', () => {
    it('returns 400 for query too short', async () => {
      const res = await request(app).get('/api/verification/search?q=a');
      expect(res.status).toBe(400);
    });

    it('returns parcels array for valid search', async () => {
      const res = await request(app).get('/api/verification/search?q=Verify');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('parcels');
      expect(Array.isArray(res.body.parcels)).toBe(true);
    });
  });
});
