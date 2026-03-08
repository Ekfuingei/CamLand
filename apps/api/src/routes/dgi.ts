/**
 * DGI (Direction Générale des Impôts) read-only API
 * Tax authority integration - parcel records, payments, dashboard
 */

import { Router } from 'express';
import { prisma } from '@camland/database';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

import { optionalAuth } from '../middleware/auth.js';

export const dgiRouter = Router();
dgiRouter.use(optionalAuth);

// DGI API key or role-based: ministry_officer with dgi role
const DGI_API_KEY = process.env.DGI_API_KEY;

function isDgiAuthorized(req: AuthRequest): boolean {
  if (req.user && ['ministry_officer', 'admin'].includes(req.user.role)) return true;
  const key = req.headers['x-dgi-api-key'] as string;
  return !!DGI_API_KEY && key === DGI_API_KEY;
}

dgiRouter.get('/parcels', async (req, res) => {
  try {
    const authReq = req as AuthRequest;
    if (!isDgiAuthorized(authReq)) {
      return res.status(403).json({ success: false, error: 'DGI access required' });
    }
    const year = parseInt((req.query.year as string) ?? String(new Date().getFullYear()), 10);
    const parcels = await prisma.parcel.findMany({
      where: { status: 'active' },
      select: {
        parcelId: true,
        region: true,
        division: true,
        areaSqm: true,
        landUse: true,
        estimatedValueFcfa: true,
        taxRecords: {
          where: { year },
          select: { amountFcfa: true, status: true, paidAt: true, penaltyFcfa: true },
        },
      },
      take: 1000,
    });
    res.json({ success: true, year, parcels });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to fetch' });
  }
});

dgiRouter.get('/tax-summary', async (req, res) => {
  try {
    const authReq = req as AuthRequest;
    if (!isDgiAuthorized(authReq)) {
      return res.status(403).json({ success: false, error: 'DGI access required' });
    }
    const year = parseInt((req.query.year as string) ?? String(new Date().getFullYear()), 10);
    const [billed, paid, pending, lien] = await Promise.all([
      prisma.taxRecord.aggregate({ where: { year }, _sum: { amountFcfa: true }, _count: true }),
      prisma.taxRecord.aggregate({ where: { year, status: 'paid' }, _sum: { amountFcfa: true }, _count: true }),
      prisma.taxRecord.count({ where: { year, status: { in: ['pending', 'overdue'] } } }),
      prisma.taxRecord.count({ where: { year, status: 'lien' } }),
    ]);
    res.json({
      success: true,
      year,
      totalBilled: billed._sum.amountFcfa ?? 0,
      totalPaid: paid._sum.amountFcfa ?? 0,
      collectionRate: (billed._sum.amountFcfa ?? 0) > 0
        ? Math.round(((paid._sum.amountFcfa ?? 0) / (billed._sum.amountFcfa ?? 1)) * 100)
        : 0,
      pendingCount: pending,
      lienCount: lien,
    });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to fetch' });
  }
});
