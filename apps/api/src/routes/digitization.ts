/**
 * Retroactive digitization phases 0–5 API
 * Phase 0: Paper inventory | 1: Scanning | 2: OCR | 3: Geometry | 4: Validation | 5: Blockchain
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const digitizationRouter = Router();

const phaseSchema = z.object({
  parcelId: z.string(),
  phase: z.number().min(0).max(5),
  metadata: z.record(z.unknown()).optional(),
});

digitizationRouter.post('/phase', authenticate, requireRole('ministry_officer', 'field_agent'), async (req: AuthRequest, res) => {
  try {
    const { parcelId, phase, metadata } = phaseSchema.parse(req.body);
    const parcel = await prisma.parcel.findFirst({ where: { OR: [{ id: parcelId }, { parcelId }] } });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: `digitization_phase_${phase}`,
        resource: 'parcel',
        resourceId: parcel.id,
        metadata: { phase, parcelId: parcel.parcelId, ...metadata },
      },
    });
    res.json({ success: true, phase, parcelId: parcel.parcelId });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to record phase' });
  }
});

digitizationRouter.get('/status/:parcelId', authenticate, async (req: AuthRequest, res) => {
  try {
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: req.params.parcelId }, { parcelId: req.params.parcelId }] },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });

    const logs = await prisma.auditLog.findMany({
      where: { resource: 'parcel', resourceId: parcel.id, action: { startsWith: 'digitization_phase_' } },
      orderBy: { createdAt: 'desc' },
    });
    const phases = logs.map((l) => {
      const m = l.action.match(/digitization_phase_(\d)/);
      return m ? parseInt(m[1], 10) : -1;
    }).filter((p) => p >= 0);
    const maxPhase = phases.length ? Math.max(...phases) : -1;
    res.json({ parcelId: parcel.parcelId, currentPhase: maxPhase, phases: [...new Set(phases)].sort() });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to get status' });
  }
});
