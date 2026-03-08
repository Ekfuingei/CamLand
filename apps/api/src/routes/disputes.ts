/**
 * Dispute filing and resolution workflow
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { sendSms } from '@camland/sms';
import { scoreDisputeRisk } from '@camland/ai';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const disputesRouter = Router();

disputesRouter.get('/', authenticate, requireRole('judge', 'ministry_officer', 'notary', 'admin'), async (req: AuthRequest, res) => {
  try {
    const status = req.query.status as string | undefined;
    const disputes = await prisma.dispute.findMany({
      where: status ? { status } : undefined,
      include: { parcel: { select: { parcelId: true } }, filer: { select: { firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ disputes });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to list disputes' });
  }
});

const fileSchema = z.object({
  parcelId: z.string(),
  evidenceHashes: z.array(z.string()),
  paymentRef: z.string().optional(), // Required: ref from /disputes/initiate-payment
});

disputesRouter.post('/initiate-payment', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const { parcelId } = req.body as { parcelId: string };
    if (!parcelId) return res.status(400).json({ success: false, error: 'parcelId required' });
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: parcelId }, { parcelId }] },
      include: { owner: true, disputes: { where: { status: { notIn: ['resolved'] } } } },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });
    if (parcel.ownerId === req.user!.id) return res.status(400).json({ success: false, error: 'Cannot dispute own parcel' });
    if (parcel.disputes.length > 0) return res.status(400).json({ success: false, error: 'Dispute already active' });

    const { initiatePayment } = await import('@camland/payments');
    const { FEES } = await import('@camland/fees');
    const filer = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { phone: true } });
    if (!filer?.phone) return res.status(400).json({ success: false, error: 'Numéro de téléphone requis pour le paiement' });
    const ref = `dispute-${parcel.id}-${Date.now()}`;
    const result = await initiatePayment({
      amountFcfa: FEES.DISPUTE_FILING,
      phone: filer.phone,
      reference: ref,
      description: `Frais de dépôt de litige - Parcelle ${parcel.parcelId}`,
    });
    res.json({
      success: true,
      paymentRef: ref,
      amountFcfa: FEES.DISPUTE_FILING,
      status: result.status,
      message: result.status === 'completed' ? 'Payé. Vous pouvez déposer le litige.' : 'Payez via Mobile Money, puis appelez /file avec paymentRef.',
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : 'Failed' });
  }
});

disputesRouter.post('/file', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const body = fileSchema.parse(req.body);
    const { parcelId, evidenceHashes, paymentRef } = body;
    const filerId = req.user!.id;

    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: parcelId }, { parcelId: parcelId }] },
      include: { owner: true, disputes: { where: { status: { notIn: ['resolved'] } } } },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });
    if (parcel.ownerId === filerId) return res.status(400).json({ success: false, error: 'Cannot dispute own parcel' });
    if (parcel.disputes.length > 0) return res.status(400).json({ success: false, error: 'Dispute already active' });

    if (paymentRef) {
      const paid = await prisma.paymentRecord.findUnique({
        where: { reference: paymentRef },
      });
      const isPaid = paid?.status === 'completed';
      if (!isPaid) {
        if (!paid) {
          const { getPaymentStatus } = await import('@camland/payments');
          const status = await getPaymentStatus(paymentRef);
          if (status !== 'completed' && !process.env.DISPUTE_FEE_BYPASS) {
            return res.status(402).json({
              success: false,
              error: 'Paiement des 5 000 FCFA requis. Payez via Mobile Money puis réessayez.',
              paymentRef,
              amountFcfa: 5000,
            });
          }
        } else {
          return res.status(402).json({
            success: false,
            error: 'Paiement non confirmé. Réessayez ou contactez le support.',
            paymentRef,
            amountFcfa: 5000,
          });
        }
      }
    } else {
      return res.status(400).json({
        success: false,
        error: 'paymentRef requis. Appelez POST /disputes/initiate-payment, payez 5 000 FCFA, puis rappelez /file avec paymentRef.',
        amountFcfa: 5000,
      });
    }

    // AI dispute risk scoring - surfaces in court/ministry UI for review
    const [lastTransfer, neighboringDisputes] = await Promise.all([
      prisma.transaction.findFirst({
        where: { parcelId: parcel.id, type: { in: ['sale', 'registration'] } },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
      prisma.dispute.count({
        where: {
          parcel: { region: parcel.region, division: parcel.division },
          status: { notIn: ['resolved'] },
        },
      }),
    ]);
    const riskResult = await scoreDisputeRisk({
      parcelId: parcel.id,
      region: parcel.region,
      lastTransferDaysAgo: lastTransfer
        ? Math.floor((Date.now() - lastTransfer.createdAt.getTime()) / (24 * 60 * 60 * 1000))
        : undefined,
      neighboringDisputes: neighboringDisputes > 0 ? neighboringDisputes : undefined,
    });

    const dispute = await prisma.dispute.create({
      data: {
        parcelId: parcel.id,
        filerId,
        evidenceHashes: evidenceHashes as object,
        status: 'filed',
        disputeRiskScore: riskResult.riskScore,
        disputeRiskRecommendation: riskResult.recommendation,
      },
    });

    await prisma.parcel.update({ where: { id: parcel.id }, data: { status: 'frozen' } });

    // SMS to parcel owner
    sendSms(parcel.owner.phone, `CamLand: Un litige a été déposé sur la parcelle ${parcel.parcelId}. La parcelle est gelée.`, 'parcel_frozen').catch(() => {});

    res.status(201).json({
      success: true,
      dispute: {
        id: dispute.id,
        status: 'filed',
        disputeRiskScore: dispute.disputeRiskScore,
        disputeRiskRecommendation: dispute.disputeRiskRecommendation,
      },
      message: 'Dispute filed. Parcel frozen. Case assigned for review.',
    });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to file dispute' });
  }
});

disputesRouter.patch('/:id/status', authenticate, requireRole('notary', 'ministry_officer'), async (req: AuthRequest, res) => {
  try {
    const { status } = req.body as { status: string };
    if (!['under_review', 'adjudication'].includes(status)) return res.status(400).json({ success: false, error: 'Invalid status' });

    const dispute = await prisma.dispute.update({
      where: { id: req.params.id },
      data: { status },
    });
    res.json({ success: true, dispute });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to update' });
  }
});

disputesRouter.post('/:id/ruling', authenticate, requireRole('judge', 'admin'), async (req: AuthRequest, res) => {
  try {
    const { winnerId, ruling } = req.body as { winnerId: string; ruling: string };
    if (!winnerId) return res.status(400).json({ success: false, error: 'winnerId required' });

    const dispute = await prisma.dispute.findUnique({
      where: { id: req.params.id },
      include: { parcel: { include: { owner: true } }, filer: true },
    });
    if (!dispute) return res.status(404).json({ success: false, error: 'Dispute not found' });
    if (dispute.status === 'resolved') return res.status(400).json({ success: false, error: 'Already resolved' });

    const winner = await prisma.user.findUnique({ where: { id: winnerId } });
    if (!winner) return res.status(404).json({ success: false, error: 'Winner not found' });

    const filerWon = dispute.filerId === winnerId;
    const refundDue = filerWon && !dispute.filingFeeRefunded;

    const previousOwnerId = dispute.parcel.ownerId;
    await prisma.$transaction([
      prisma.dispute.update({
        where: { id: dispute.id },
        data: {
          status: 'resolved',
          winnerId,
          previousOwnerId,
          ruling: ruling ?? null,
          resolvedAt: new Date(),
          filingFeeRefunded: refundDue,
        },
      }),
      prisma.parcel.update({
        where: { id: dispute.parcelId },
        data: { ownerId: winnerId, ownerWalletAddress: winner.walletAddress ?? '', status: 'active' },
      }),
    ]);

    // SMS to both parties
    sendSms(winner.phone, `CamLand: Litige résolu. Vous êtes déclaré propriétaire de la parcelle ${dispute.parcel.parcelId}.`, 'dispute_resolved').catch(() => {});
    if (dispute.parcel.ownerId !== winnerId) {
      sendSms(dispute.parcel.owner.phone, `CamLand: Litige résolu. La parcelle ${dispute.parcel.parcelId} a été attribuée à une autre partie.`, 'dispute_resolved').catch(() => {});
    }
    if (filerWon && refundDue) {
      sendSms(dispute.filer.phone, `CamLand: Vous avez gagné le litige. Les 5 000 FCFA de frais seront remboursés.`, 'dispute_resolved').catch(() => {});
    }

    res.json({ success: true, message: 'Ruling issued and executed', filingFeeRefunded: refundDue });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to issue ruling' });
  }
});

/** Appeal ruling - max once per dispute. Only the losing party may appeal. */
disputesRouter.post('/:id/appeal', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const dispute = await prisma.dispute.findUnique({ where: { id: req.params.id }, include: { parcel: true } });
    if (!dispute) return res.status(404).json({ success: false, error: 'Dispute not found' });
    if (dispute.status !== 'resolved') return res.status(400).json({ success: false, error: 'Can only appeal resolved disputes' });
    if (dispute.appealCount >= 1) return res.status(400).json({ success: false, error: 'Appeal limit reached (1 per case)' });
    if (!dispute.winnerId) return res.status(400).json({ success: false, error: 'No ruling to appeal' });

    const loserId = dispute.winnerId === dispute.filerId ? dispute.previousOwnerId : dispute.filerId;
    if (req.user!.id !== loserId) return res.status(403).json({ success: false, error: 'Only the losing party may appeal' });

    await prisma.dispute.update({
      where: { id: dispute.id },
      data: { status: 'appealed', appealCount: { increment: 1 } },
    });
    res.json({ success: true, message: 'Appeal filed. Case reopened for review.' });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to file appeal' });
  }
});
