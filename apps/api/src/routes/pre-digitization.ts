/**
 * Pre-digitization tribunal API - resolve conflicts before digitizing
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const preDigitizationRouter = Router();

const createSchema = z.object({
  claimant1Id: z.string(),
  claimant2Id: z.string(),
  parcelRef: z.string(),
});

preDigitizationRouter.post('/', authenticate, requireRole('ministry_officer', 'judge'), async (req: AuthRequest, res) => {
  try {
    const data = createSchema.parse(req.body);
    const deadlineAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const case_ = await prisma.preDigitizationCase.create({
      data: { ...data, deadlineAt },
    });
    res.status(201).json({ success: true, case: case_ });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to create case' });
  }
});

preDigitizationRouter.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const cases = await prisma.preDigitizationCase.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json({ cases });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to list cases' });
  }
});

preDigitizationRouter.patch('/:id/ruling', authenticate, requireRole('ministry_officer', 'judge'), async (req: AuthRequest, res) => {
  try {
    const { rulingHash, winnerId } = z.object({ rulingHash: z.string(), winnerId: z.string() }).parse(req.body);
    const case_ = await prisma.preDigitizationCase.update({
      where: { id: req.params.id },
      data: { rulingHash, winnerId, status: 'resolved' },
    });
    res.json({ success: true, case: case_ });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to record ruling' });
  }
});
