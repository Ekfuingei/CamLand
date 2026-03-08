/**
 * Whistleblower mechanism - report fraud, manipulation, corruption
 * Anonymous or identified; handled by independent office
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { authenticate, optionalAuth, requireRole, type AuthRequest } from '../middleware/auth.js';

export const whistleblowerRouter = Router();

const reportSchema = z.object({
  category: z.enum(['fraud', 'manipulation', 'corruption', 'other']),
  description: z.string().min(20).max(5000),
  evidenceRefs: z.string().optional(), // Comma-separated IPFS hashes
});

whistleblowerRouter.post('/report', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const body = reportSchema.parse(req.body);
    const report = await prisma.whistleblowerReport.create({
      data: {
        reporterId: req.user?.id ?? null,
        category: body.category,
        description: body.description,
        evidenceRefs: body.evidenceRefs ?? null,
        status: 'pending',
      },
    });
    res.status(201).json({
      success: true,
      id: report.id,
      message: 'Report received. It will be reviewed by an independent office.',
    });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to submit report' });
  }
});

whistleblowerRouter.get('/', authenticate, requireRole('admin', 'whistleblower_officer'), async (req: AuthRequest, res) => {
  try {
    const status = req.query.status as string | undefined;
    const reports = await prisma.whistleblowerReport.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ success: true, reports });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to list reports' });
  }
});

whistleblowerRouter.patch('/:id/status', authenticate, requireRole('admin', 'whistleblower_officer'), async (req: AuthRequest, res) => {
  try {
    const { status } = req.body as { status: string };
    if (!['pending', 'under_review', 'resolved'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status' });
    }
    const report = await prisma.whistleblowerReport.update({
      where: { id: req.params.id },
      data: { status },
    });
    res.json({ success: true, report });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to update' });
  }
});
