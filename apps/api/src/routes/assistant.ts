/**
 * Citizen assistant API - conversational AI for web portal
 * POST /api/assistant/chat - send message, get AI response
 */

import { Router } from 'express';
import { z } from 'zod';
import { citizenAssistant } from '@camland/ai';
import { authenticate, type AuthRequest } from '../middleware/auth.js';

export const assistantRouter = Router();

const chatSchema = z.object({
  message: z.string().min(1).max(2000),
  language: z.string().optional(),
  currentStep: z.string().optional(),
});

assistantRouter.post('/chat', authenticate, async (req: AuthRequest, res) => {
  try {
    const body = chatSchema.parse(req.body);
    const reply = await citizenAssistant(body.message, {
      language: body.language ?? 'auto',
      currentStep: body.currentStep,
    });
    res.json({ success: true, reply });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ success: false, error: e.errors });
    }
    res.status(500).json({ success: false, error: 'Assistant unavailable' });
  }
});
