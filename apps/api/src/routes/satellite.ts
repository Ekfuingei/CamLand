/**
 * Satellite image analysis API - boundary detection via Gemini Vision
 */

import { Router } from 'express';
import { z } from 'zod';
import { analyzeSatelliteBoundary } from '@camland/ai';
import { runSatelliteMonitoring } from '../services/satelliteMonitoring.js';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const satelliteRouter = Router();

const analyzeSchema = z.object({
  imageBase64: z.string().min(1),
  center: z.object({ lat: z.number(), lng: z.number() }).optional(),
});

satelliteRouter.post('/analyze-boundary', authenticate, requireRole('field_agent', 'ministry_officer'), async (req: AuthRequest, res) => {
  try {
    const { imageBase64, center } = analyzeSchema.parse(req.body);
    const result = await analyzeSatelliteBoundary(imageBase64, center);
    res.json({ success: true, ...result });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Analysis failed' });
  }
});

/** Run continuous satellite monitoring - cron/manual (Section 8) */
satelliteRouter.post('/run-monitoring', authenticate, requireRole('ministry_officer', 'admin'), async (req, res) => {
  try {
    const { batchSize } = (req.body as { batchSize?: number }) ?? {};
    const result = await runSatelliteMonitoring(batchSize ?? 10);
    res.json({ success: true, ...result });
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : 'Monitoring failed' });
  }
});
