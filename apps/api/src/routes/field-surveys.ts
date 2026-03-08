/**
 * Field boundary surveys - GPS-walked parcel polygons from field agent app
 * Section 5 - "walk a parcel boundary with GPS tracking... draw the polygon in real time"
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { approximateAreaSqm } from '@camland/gis';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const fieldSurveysRouter = Router();

const createSchema = z.object({
  parcelId: z.string().optional(),
  geometry: z.object({
    type: z.literal('Polygon'),
    coordinates: z.array(z.array(z.array(z.number()))),
  }),
  notes: z.string().optional(),
  photos: z.array(z.string()).optional(),
});

fieldSurveysRouter.post('/', authenticate, requireRole('field_agent', 'ministry_officer'), async (req: AuthRequest, res) => {
  try {
    const body = createSchema.parse(req.body);
    const parcelId = body.parcelId
      ? (await prisma.parcel.findFirst({ where: { OR: [{ id: body.parcelId }, { parcelId: body.parcelId }] } }))?.id ?? null
      : null;

    const areaSqm = approximateAreaSqm(body.geometry.coordinates);

    const survey = await prisma.fieldBoundarySurvey.create({
      data: {
        parcelId,
        agentId: req.user!.id,
        geometry: body.geometry as object,
        notes: body.notes ?? null,
        photos: (body.photos ?? []) as object,
      },
    });
    res.status(201).json({ success: true, survey: { id: survey.id, areaSqm } });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : 'Failed' });
  }
});

fieldSurveysRouter.get('/', authenticate, requireRole('field_agent', 'ministry_officer'), async (req: AuthRequest, res) => {
  try {
    const parcelId = req.query.parcelId as string | undefined;
    const surveys = await prisma.fieldBoundarySurvey.findMany({
      where: parcelId ? { parcelId } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, surveys });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to list surveys' });
  }
});
