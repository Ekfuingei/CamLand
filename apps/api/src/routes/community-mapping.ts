/**
 * Community mapping API - village chief + elders collectively map land
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const communityMappingRouter = Router();

const createSchema = z.object({
  region: z.string(),
  division: z.string(),
  village: z.string(),
  chiefId: z.string(),
  ipfsHash: z.string().optional(),
});

communityMappingRouter.post('/', authenticate, requireRole('field_agent', 'ministry_officer'), async (req: AuthRequest, res) => {
  try {
    const data = createSchema.parse(req.body);
    const session = await prisma.communityMappingSession.create({ data });
    res.status(201).json({ success: true, session });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to create session' });
  }
});

communityMappingRouter.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const sessions = await prisma.communityMappingSession.findMany({
      orderBy: { mappedAt: 'desc' },
    });
    res.json({ sessions });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to list sessions' });
  }
});

communityMappingRouter.patch('/:id/confirm', authenticate, requireRole('ministry_officer'), async (req: AuthRequest, res) => {
  try {
    const session = await prisma.communityMappingSession.update({
      where: { id: req.params.id },
      data: { status: 'confirmed' },
    });
    res.json({ success: true, session });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to confirm' });
  }
});
