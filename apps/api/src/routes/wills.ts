/**
 * Digital will: create, update, execute on death
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { uploadJsonToIpfs } from '@camland/ipfs';
import { FEES } from '@camland/fees';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const willsRouter = Router();

const createSchema = z.object({
  heirs: z.array(z.object({
    parcelId: z.string(),
    heirNationalId: z.string(),
    sharePct: z.number().min(0).max(100),
    isMinor: z.boolean().optional(),
    guardianNationalId: z.string().optional(),
  })),
});

willsRouter.post('/', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const { heirs } = createSchema.parse(req.body);
    const ownerId = req.user!.id;

    const willData = { ownerId, heirs, createdAt: new Date().toISOString() };
    const { ipfsHash } = await uploadJsonToIpfs(willData);

    const existing = await prisma.will.findFirst({ where: { ownerId }, include: { heirs: true } });
    const version = existing ? existing.version + 1 : 1;

    const will = existing
      ? await prisma.will.update({
          where: { id: existing.id },
          data: { ipfsHash, version },
        })
      : await prisma.will.create({
          data: { ownerId, ipfsHash, version },
        });

    if (existing) {
      await prisma.willHeir.deleteMany({ where: { willId: will.id } });
    }

    for (const h of heirs) {
      const parcel = await prisma.parcel.findFirst({ where: { OR: [{ id: h.parcelId }, { parcelId: h.parcelId }] } });
      if (!parcel || parcel.ownerId !== ownerId) continue;
      const heir = await prisma.user.findFirst({ where: { nationalId: h.heirNationalId } });
      if (!heir) continue;
      const guardian = h.guardianNationalId
        ? await prisma.user.findFirst({ where: { nationalId: h.guardianNationalId } })
        : null;
      await prisma.willHeir.create({
        data: {
          willId: will.id,
          parcelId: parcel.id,
          heirId: heir.id,
          sharePct: h.sharePct,
          isMinor: h.isMinor ?? false,
          guardianId: guardian?.id ?? null,
        },
      });
    }

    res.status(201).json({
      success: true,
      will: { id: will.id, ipfsHash, version },
      fee: FEES.DIGITAL_WILL,
    });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to create will' });
  }
});

willsRouter.get('/me', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const will = await prisma.will.findFirst({
      where: { ownerId: req.user!.id },
      include: { heirs: { include: { parcel: { select: { parcelId: true } } } } },
    });
    if (!will) return res.status(404).json({ success: false, error: 'No will found' });
    res.json({ success: true, will });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to fetch will' });
  }
});
