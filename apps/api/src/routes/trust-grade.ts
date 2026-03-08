/**
 * Trust grade upgrade workflow
 * A=full docs+survey | B=docs | C=community | D=witness | E=unverified
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

const GRADES = ['A', 'B', 'C', 'D', 'E'] as const;
const GRADE_ORDER = { A: 0, B: 1, C: 2, D: 3, E: 4 };

export const trustGradeRouter = Router();

const upgradeSchema = z.object({
  parcelId: z.string(),
  newGrade: z.enum(GRADES),
  reason: z.string().optional(),
});

trustGradeRouter.post('/upgrade', authenticate, requireRole('ministry_officer'), async (req: AuthRequest, res) => {
  try {
    const { parcelId, newGrade, reason } = upgradeSchema.parse(req.body);
    const parcel = await prisma.parcel.findFirst({ where: { OR: [{ id: parcelId }, { parcelId }] } });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });

    const current = parcel.trustGrade as keyof typeof GRADE_ORDER;
    const currentIdx = GRADE_ORDER[current] ?? 4;
    const newIdx = GRADE_ORDER[newGrade];
    if (newIdx >= currentIdx) return res.status(400).json({ success: false, error: 'New grade must be higher (A best)' });

    await prisma.$transaction([
      prisma.parcel.update({
        where: { id: parcel.id },
        data: { trustGrade: newGrade },
      }),
      prisma.auditLog.create({
        data: {
          userId: req.user!.id,
          action: 'trust_grade_upgrade',
          resource: 'parcel',
          resourceId: parcel.id,
          metadata: { from: current, to: newGrade, reason },
        },
      }),
    ]);
    res.json({ success: true, parcelId: parcel.parcelId, trustGrade: newGrade });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to upgrade' });
  }
});

trustGradeRouter.get('/:parcelId', authenticate, async (req: AuthRequest, res) => {
  try {
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: req.params.parcelId }, { parcelId: req.params.parcelId }] },
      select: { parcelId: true, trustGrade: true },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });
    res.json({ parcel });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to get grade' });
  }
});
