/**
 * Diaspora registration API - remote owner registration via embassy
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const diasporaRouter = Router();

const createSchema = z.object({
  parcelId: z.string().optional(),
  embassyRef: z.string(),
  localRepId: z.string(),
});

diasporaRouter.post('/', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const { parcelId, embassyRef, localRepId } = createSchema.parse(req.body);
    const ownerId = req.user!.id;

    let parcelDbId: string | null = null;
    if (parcelId) {
      const p = await prisma.parcel.findFirst({ where: { OR: [{ id: parcelId }, { parcelId }] } });
      parcelDbId = p?.id ?? null;
    }

    const reg = await prisma.diasporaRegistration.create({
      data: { ownerId, parcelId: parcelDbId, embassyRef, localRepId },
    });
    res.status(201).json({ success: true, registration: reg });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to create registration' });
  }
});

diasporaRouter.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const registrations = await prisma.diasporaRegistration.findMany({
      where: { ownerId: userId },
      include: { parcel: { select: { parcelId: true } } },
    });
    res.json({ registrations });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to list registrations' });
  }
});

diasporaRouter.patch('/:id/verify', authenticate, requireRole('ministry_officer'), async (req: AuthRequest, res) => {
  try {
    const reg = await prisma.diasporaRegistration.update({
      where: { id: req.params.id },
      data: { status: 'verified', videoVerifiedAt: new Date() },
    });
    res.json({ success: true, registration: reg });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to verify' });
  }
});

diasporaRouter.patch('/:id/complete', authenticate, requireRole('ministry_officer'), async (req: AuthRequest, res) => {
  try {
    const reg = await prisma.diasporaRegistration.update({
      where: { id: req.params.id },
      data: { status: 'completed' },
    });
    res.json({ success: true, registration: reg });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to complete' });
  }
});
