/**
 * Drone survey API - orthophoto uploads for high-priority areas
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const droneSurveysRouter = Router();

const createSchema = z.object({
  parcelId: z.string(),
  ipfsHash: z.string(),
  flownAt: z.string().datetime().or(z.date()),
});

droneSurveysRouter.post('/', authenticate, requireRole('field_agent', 'ministry_officer'), async (req: AuthRequest, res) => {
  try {
    const { parcelId, ipfsHash, flownAt } = createSchema.parse(req.body);
    const parcel = await prisma.parcel.findFirst({ where: { OR: [{ id: parcelId }, { parcelId }] } });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });

    const survey = await prisma.droneSurvey.create({
      data: { parcelId: parcel.id, ipfsHash, flownAt: new Date(flownAt) },
    });
    res.status(201).json({ success: true, survey });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to create survey' });
  }
});

droneSurveysRouter.get('/parcel/:parcelId', authenticate, async (req: AuthRequest, res) => {
  try {
    const parcel = await prisma.parcel.findFirst({ where: { OR: [{ id: req.params.parcelId }, { parcelId: req.params.parcelId }] } });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });

    const surveys = await prisma.droneSurvey.findMany({
      where: { parcelId: parcel.id },
      orderBy: { flownAt: 'desc' },
    });
    res.json({ surveys });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to list surveys' });
  }
});
