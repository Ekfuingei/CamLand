/**
 * Mortgage: parcel encumbered until loan repaid
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const mortgagesRouter = Router();

const createSchema = z.object({
  parcelId: z.string(),
  bankId: z.string(),
  principalFcfa: z.number().positive(),
});

mortgagesRouter.post('/', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const { parcelId, bankId, principalFcfa } = createSchema.parse(req.body);
    const ownerId = req.user!.id;

    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: parcelId }, { parcelId }] },
      include: { taxRecords: { where: { status: 'pending' } }, disputes: { where: { status: { notIn: ['resolved'] } } } },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });
    if (parcel.ownerId !== ownerId) return res.status(403).json({ success: false, error: 'Not owner' });
    if (parcel.status === 'encumbered') return res.status(400).json({ success: false, error: 'Parcel already encumbered' });
    if (parcel.taxRecords.length > 0) return res.status(400).json({ success: false, error: 'Outstanding tax' });

    const mortgage = await prisma.mortgage.create({
      data: { parcelId: parcel.id, ownerId, bankId, principalFcfa, status: 'active' },
    });

    await prisma.parcel.update({ where: { id: parcel.id }, data: { status: 'encumbered' } });

    res.status(201).json({ success: true, mortgage: { id: mortgage.id }, message: 'Mortgage registered. Parcel encumbered.' });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to register mortgage' });
  }
});

mortgagesRouter.post('/:id/repay', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const mortgage = await prisma.mortgage.findUnique({ where: { id: req.params.id }, include: { parcel: true } });
    if (!mortgage || mortgage.status !== 'active') return res.status(404).json({ success: false, error: 'Mortgage not found' });
    if (mortgage.ownerId !== req.user!.id) return res.status(403).json({ success: false, error: 'Not owner' });

    await prisma.$transaction([
      prisma.mortgage.update({ where: { id: mortgage.id }, data: { status: 'repaid' } }),
      prisma.parcel.update({ where: { id: mortgage.parcelId }, data: { status: 'active' } }),
    ]);
    res.json({ success: true, message: 'Mortgage repaid. Lien released.' });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to repay' });
  }
});
