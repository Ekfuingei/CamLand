/**
 * Quarterly land price indices per district
 * Section 8 - Land Valuation; published for public, banks, investors
 */

import { Router } from 'express';
import { prisma } from '@camland/database';
import { estimateLandValue } from '@camland/ai';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const landPriceIndexRouter = Router();

/** Public: get price indices by region/division/quarter */
landPriceIndexRouter.get('/', async (req, res) => {
  try {
    const { region, division, quarter, landUse } = req.query as Record<string, string | undefined>;
    const where: Record<string, unknown> = {};
    if (region) where.region = region;
    if (division) where.division = division;
    if (quarter) where.quarter = quarter;
    if (landUse) where.landUse = landUse;

    const indices = await prisma.landPriceIndex.findMany({
      where,
      orderBy: { quarter: 'desc' },
      take: 100,
    });
    res.json({ success: true, indices });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to fetch indices' });
  }
});

/** Publish/update quarterly indices - ministry only */
landPriceIndexRouter.post('/publish', authenticate, requireRole('ministry_officer', 'admin'), async (req: AuthRequest, res) => {
  try {
    const { year, quarter } = req.body as { year: number; quarter: number };
    const y = year ?? new Date().getFullYear();
    const q = quarter ?? Math.ceil((new Date().getMonth() + 1) / 3);

    const parcels = await prisma.parcel.findMany({
      where: { status: 'active' },
      select: { id: true, region: true, division: true, landUse: true, areaSqm: true, estimatedValueFcfa: true },
    });

    const byKey = new Map<string, { total: number; count: number }>();
    for (const p of parcels) {
      const val = p.estimatedValueFcfa ?? estimateLandValue({
        areaSqm: p.areaSqm,
        landUse: p.landUse,
        region: p.region,
      });
      const pricePerSqm = val / p.areaSqm;
      const key = `${p.region}|${p.division}|${p.landUse}`;
      const cur = byKey.get(key) ?? { total: 0, count: 0 };
      cur.total += pricePerSqm;
      cur.count += 1;
      byKey.set(key, cur);
    }

    const quarterStr = `${y}-Q${q}`;
    let count = 0;
    for (const [key, { total, count: c }] of byKey) {
      const [region, division, landUse] = key.split('|');
      const pricePerSqm = c > 0 ? total / c : 0;
      await prisma.landPriceIndex.upsert({
        where: {
          region_division_quarter_landUse: { region, division, quarter: quarterStr, landUse },
        },
        create: { region, division, quarter: quarterStr, pricePerSqm, landUse, parcelCount: c },
        update: { pricePerSqm, parcelCount: c },
      });
      count++;
    }

    res.json({ success: true, published: count, quarter: quarterStr });
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : 'Failed' });
  }
});
