/**
 * Inheritance workflows: with will, without will
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { uploadJsonToIpfs } from '@camland/ipfs';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const inheritanceRouter = Router();

// Create/update digital will
const willSchema = z.object({
  heirs: z.array(z.object({
    parcelId: z.string(),
    heirNationalId: z.string(),
    sharePct: z.number().min(0).max(100),
    isMinor: z.boolean().optional(),
    guardianNationalId: z.string().optional(),
  })),
});

inheritanceRouter.post('/will', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const { heirs } = willSchema.parse(req.body);
    const ownerId = req.user!.id;

    const willData = { ownerId, heirs, createdAt: new Date().toISOString() };
    const { ipfsHash } = await uploadJsonToIpfs(willData);

    const existing = await prisma.will.findFirst({ where: { ownerId } });
    const version = existing ? existing.version + 1 : 1;

    const will = existing
      ? await prisma.will.update({
          where: { id: existing.id },
          data: { ipfsHash, version },
        })
      : await prisma.will.create({
          data: { ownerId, ipfsHash, version },
        });

    if (existing) await prisma.willHeir.deleteMany({ where: { willId: will.id } });
    for (const h of heirs) {
      const parcel = await prisma.parcel.findFirst({ where: { OR: [{ id: h.parcelId }, { parcelId: h.parcelId }] } });
      if (!parcel || parcel.ownerId !== ownerId) continue;
      const heir = await prisma.user.findFirst({ where: { nationalId: h.heirNationalId } });
      if (!heir) continue;
      const guardian = h.guardianNationalId ? await prisma.user.findFirst({ where: { nationalId: h.guardianNationalId } }) : null;
      await prisma.willHeir.create({
        data: { willId: will.id, parcelId: parcel.id, heirId: heir.id, sharePct: h.sharePct, isMinor: h.isMinor ?? false, guardianId: guardian?.id ?? null },
      });
    }

    res.status(201).json({ success: true, will: { id: will.id, ipfsHash, version } });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to create will' });
  }
});

// Open inheritance case (without will)
inheritanceRouter.post('/case', authenticate, requireRole('citizen', 'notary'), async (req: AuthRequest, res) => {
  try {
    const { deceasedNationalId, parcelId } = req.body as { deceasedNationalId: string; parcelId: string };
    const deceased = await prisma.user.findFirst({ where: { nationalId: deceasedNationalId } });
    if (!deceased) return res.status(404).json({ success: false, error: 'Deceased not found' });
    const parcel = await prisma.parcel.findFirst({ where: { OR: [{ id: parcelId }, { parcelId }] } });
    if (!parcel || parcel.ownerId !== deceased.id) return res.status(404).json({ success: false, error: 'Parcel not found or not owned by deceased' });

    const existing = await prisma.inheritanceCase.findFirst({ where: { parcelId: parcel.id, status: 'open' } });
    if (existing) return res.status(400).json({ success: false, error: 'Case already open' });

    const c = await prisma.inheritanceCase.create({
      data: { deceasedId: deceased.id, parcelId: parcel.id, status: 'open' },
    });
    res.status(201).json({ success: true, case: { id: c.id } });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to open case' });
  }
});

// Complete inheritance case with ruling. Minor heirs: parcel held in guardian escrow until 18.
inheritanceRouter.post('/case/:id/complete', authenticate, requireRole('notary', 'judge', 'admin'), async (req: AuthRequest, res) => {
  try {
    const { rulingHash, heirs } = req.body as {
      rulingHash: string;
      heirs: { heirId: string; sharePct: number; isMinor?: boolean; guardianId?: string }[];
    };
    const c = await prisma.inheritanceCase.findUnique({ where: { id: req.params.id }, include: { parcel: true } });
    if (!c || c.status === 'completed') return res.status(404).json({ success: false, error: 'Case not found or completed' });

    const totalShare = heirs.reduce((s, h) => s + h.sharePct, 0);
    if (Math.abs(totalShare - 100) > 0.01) return res.status(400).json({ success: false, error: 'Shares must total 100%' });

    const primaryHeir = heirs[0];
    const heir = await prisma.user.findUnique({ where: { id: primaryHeir.heirId } });
    if (!heir) return res.status(404).json({ success: false, error: 'Heir not found' });

    const isMinor = primaryHeir.isMinor && primaryHeir.guardianId;
    const guardian = isMinor ? await prisma.user.findUnique({ where: { id: primaryHeir.guardianId } }) : null;
    if (isMinor && !guardian) return res.status(400).json({ success: false, error: 'Guardian required for minor heir' });

    const effectiveOwnerId = isMinor ? guardian!.id : primaryHeir.heirId;
    const effectiveWallet = isMinor ? guardian!.walletAddress ?? '' : heir.walletAddress ?? '';

    await prisma.$transaction(async (tx) => {
      await tx.inheritanceCase.update({ where: { id: c.id }, data: { status: 'completed', rulingHash, completedAt: new Date() } });
      await tx.parcel.update({
        where: { id: c.parcelId },
        data: { ownerId: effectiveOwnerId, ownerWalletAddress: effectiveWallet, status: 'active' },
      });
      for (const h of heirs) {
        await tx.inheritanceHeir.create({
          data: {
            inheritanceCaseId: c.id,
            heirId: h.heirId,
            sharePct: h.sharePct,
            isMinor: h.isMinor ?? false,
            guardianId: h.guardianId ?? null,
          },
        });
      }
      if (isMinor) {
        const releaseAt = new Date(heir.createdAt);
        releaseAt.setFullYear(releaseAt.getFullYear() + 18);
        await tx.heirEscrow.create({
          data: {
            parcelId: c.parcelId,
            heirId: primaryHeir.heirId,
            guardianId: guardian!.id,
            sharePct: primaryHeir.sharePct,
            releaseAt,
            status: 'active',
          },
        });
      }
    });
    res.json({
      success: true,
      message: isMinor ? 'Inheritance completed. Parcel held in guardian escrow until heir turns 18.' : 'Inheritance completed',
    });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to complete' });
  }
});
