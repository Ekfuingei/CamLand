/**
 * Witness chain API - 3 witnesses confirm owner claim (no documents)
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

const MIN_WITNESSES = 3;

export const witnessChainRouter = Router();

const addSchema = z.object({
  parcelId: z.string().optional(),
  ownerId: z.string(),
  statement: z.string(),
});

witnessChainRouter.post('/', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const { parcelId, ownerId, statement } = addSchema.parse(req.body);
    const witnessId = req.user!.id;
    if (witnessId === ownerId) return res.status(400).json({ success: false, error: 'Witness cannot be owner' });

    let parcelDbId: string | null = null;
    if (parcelId) {
      const p = await prisma.parcel.findFirst({ where: { OR: [{ id: parcelId }, { parcelId }] } });
      parcelDbId = p?.id ?? null;
    }

    const stmt = await prisma.witnessStatement.create({
      data: { parcelId: parcelDbId, ownerId, witnessId, statement },
    });
    res.status(201).json({ success: true, statement: stmt });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to add statement' });
  }
});

witnessChainRouter.get('/owner/:ownerId', authenticate, async (req: AuthRequest, res) => {
  try {
    const statements = await prisma.witnessStatement.findMany({
      where: { ownerId: req.params.ownerId },
      orderBy: { signedAt: 'desc' },
    });
    const canRegister = statements.length >= MIN_WITNESSES;
    res.json({ statements, canRegister, required: MIN_WITNESSES });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to list statements' });
  }
});
