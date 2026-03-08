/**
 * Sale workflow: initiate, pay, sign, cooling period, execute
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { calcTransferFee, splitRegistrationFee } from '@camland/fees';
import { sendSms } from '@camland/sms';
import { detectFraud, estimateLandValue } from '@camland/ai';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const salesRouter = Router();

salesRouter.get('/', authenticate, requireRole('notary', 'ministry_officer', 'admin'), async (req: AuthRequest, res) => {
  try {
    const status = req.query.status as string | undefined;
    const sales = await prisma.saleTransfer.findMany({
      where: status ? { status } : undefined,
      include: { parcel: { select: { parcelId: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ sales });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to list sales' });
  }
});

const initiateSchema = z.object({
  parcelId: z.string(),
  buyerNationalId: z.string(),
  amountFcfa: z.number().positive(),
});

salesRouter.post('/initiate', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const { parcelId, buyerNationalId, amountFcfa } = initiateSchema.parse(req.body);
    const sellerId = req.user!.id;

    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: parcelId }, { parcelId: parcelId }] },
      include: { owner: true, taxRecords: { where: { status: 'pending' } }, disputes: { where: { status: { notIn: ['resolved'] } } } },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });
    if (parcel.ownerId !== sellerId) return res.status(403).json({ success: false, error: 'Not parcel owner' });
    if (parcel.status !== 'active') return res.status(400).json({ success: false, error: 'Parcel not available for sale' });
    if (parcel.disputes.length > 0) return res.status(400).json({ success: false, error: 'Parcel has active dispute' });
    // Outstanding tax allowed: will be deducted from sale proceeds at completion

    const buyer = await prisma.user.findFirst({ where: { nationalId: buyerNationalId, role: 'citizen' } });
    if (!buyer) return res.status(404).json({ success: false, error: 'Buyer not found' });

    const transferFee = calcTransferFee(amountFcfa);
    const outstandingTax = parcel.taxRecords.reduce((s, r) => s + r.amountFcfa + (r.penaltyFcfa ?? 0), 0);
    const coolingEndsAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

    const sale = await prisma.saleTransfer.create({
      data: {
        parcelId: parcel.id,
        sellerId,
        buyerId: buyer.id,
        amountFcfa,
        status: 'pending',
        coolingEndsAt,
        sellerSignedAt: new Date(),
      },
    });

    await prisma.parcel.update({ where: { id: parcel.id }, data: { status: 'frozen' } });

    res.status(201).json({
      success: true,
      sale: { id: sale.id, transferFee, outstandingTax, coolingEndsAt },
      message: 'Sale initiated. Outstanding tax will be deducted from proceeds. Buyer must pay and sign.',
    });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to initiate sale' });
  }
});

salesRouter.post('/:id/buyer-sign', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const sale = await prisma.saleTransfer.findUnique({ where: { id: req.params.id }, include: { parcel: true } });
    if (!sale) return res.status(404).json({ success: false, error: 'Sale not found' });
    if (sale.buyerId !== req.user!.id) return res.status(403).json({ success: false, error: 'Not buyer' });
    if (sale.buyerSignedAt) return res.status(400).json({ success: false, error: 'Already signed' });

    await prisma.saleTransfer.update({
      where: { id: sale.id },
      data: { buyerSignedAt: new Date(), status: sale.sellerSignedAt ? 'signed' : sale.status },
    });
    res.json({ success: true, message: 'Buyer signed' });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to sign' });
  }
});

salesRouter.post('/:id/notary-sign', authenticate, requireRole('notary'), async (req: AuthRequest, res) => {
  try {
    const sale = await prisma.saleTransfer.findUnique({ where: { id: req.params.id } });
    if (!sale) return res.status(404).json({ success: false, error: 'Sale not found' });
    if (!sale.sellerSignedAt || !sale.buyerSignedAt) return res.status(400).json({ success: false, error: 'Parties must sign first' });
    if (sale.notarySignedAt) return res.status(400).json({ success: false, error: 'Already signed' });

    await prisma.saleTransfer.update({
      where: { id: sale.id },
      data: { notarySignedAt: new Date() },
    });
    res.json({ success: true, message: 'Notary signed' });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to sign' });
  }
});

salesRouter.post('/:id/mindcaf-sign', authenticate, requireRole('ministry_officer', 'admin'), async (req: AuthRequest, res) => {
  try {
    const sale = await prisma.saleTransfer.findUnique({
      where: { id: req.params.id },
      include: { parcel: true },
    });
    if (!sale) return res.status(404).json({ success: false, error: 'Sale not found' });
    if (!sale.notarySignedAt) return res.status(400).json({ success: false, error: 'Notary must sign first' });
    if (sale.mindcafSignedAt) return res.status(400).json({ success: false, error: 'Already signed' });

    // Fraud detection - flags for supervisor queue; AI does not block, humans decide
    const [recentTransfers, sameDaySigns] = await Promise.all([
      prisma.transaction.count({
        where: {
          parcelId: sale.parcelId,
          type: 'sale',
          createdAt: { gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) },
        },
      }),
      prisma.saleTransfer.count({
        where: {
          mindcafSignedAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
      }),
    ]);
    const estimatedValue = estimateLandValue({
      areaSqm: sale.parcel.areaSqm,
      landUse: sale.parcel.landUse,
      region: sale.parcel.region,
      division: sale.parcel.division,
    });
    const fraud = await detectFraud({
      parcelId: sale.parcelId,
      recentTransfers,
      declaredPrice: sale.amountFcfa,
      estimatedValue,
      officerId: req.user!.id,
      sameDayRegistrations: sameDaySigns,
    });
    if (fraud.riskScore > 0) {
      await prisma.auditLog.create({
        data: {
          userId: req.user!.id,
          action: 'fraud_flagged',
          resource: 'sale',
          resourceId: sale.id,
          metadata: { parcelId: sale.parcelId, riskScore: fraud.riskScore, flags: fraud.flags },
        },
      });
    }

    await prisma.saleTransfer.update({
      where: { id: sale.id },
      data: { mindcafSignedAt: new Date(), status: 'cooling' },
    });
    res.json({
      success: true,
      message: 'MINDCAF approved. Cooling period until ' + sale.coolingEndsAt,
      fraudFlags: fraud.riskScore > 0 ? { riskScore: fraud.riskScore, flags: fraud.flags } : undefined,
    });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to sign' });
  }
});

salesRouter.post('/:id/complete', authenticate, requireRole('ministry_officer', 'admin'), async (req: AuthRequest, res) => {
  try {
    const { forceComplete } = (req.body as { forceComplete?: boolean }) ?? {};
    const sale = await prisma.saleTransfer.findUnique({
      where: { id: req.params.id },
      include: { parcel: { include: { owner: true, taxRecords: { where: { status: 'pending' } } } } },
    });
    if (!sale) return res.status(404).json({ success: false, error: 'Sale not found' });
    if (sale.status === 'completed') return res.status(400).json({ success: false, error: 'Already completed' });
    if (!sale.mindcafSignedAt) return res.status(400).json({ success: false, error: 'MINDCAF must approve first' });
    if (new Date() < (sale.coolingEndsAt ?? new Date())) return res.status(400).json({ success: false, error: 'Cooling period not elapsed' });

    const buyer = await prisma.user.findUnique({ where: { id: sale.buyerId } });
    if (!buyer) return res.status(404).json({ success: false, error: 'Buyer not found' });

    // Fraud detection - high risk requires forceComplete for supervisor override
    const [recentTransfers, sameDayCompletions] = await Promise.all([
      prisma.transaction.count({
        where: {
          parcelId: sale.parcelId,
          type: 'sale',
          createdAt: { gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) },
        },
      }),
      prisma.saleTransfer.count({
        where: {
          status: 'completed',
          completedAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
      }),
    ]);
    const estimatedValue = estimateLandValue({
      areaSqm: sale.parcel.areaSqm,
      landUse: sale.parcel.landUse,
      region: sale.parcel.region,
      division: sale.parcel.division,
    });
    const fraud = await detectFraud({
      parcelId: sale.parcelId,
      recentTransfers,
      declaredPrice: sale.amountFcfa,
      estimatedValue,
      officerId: req.user!.id,
      sameDayRegistrations: sameDayCompletions,
    });
    if (fraud.riskScore >= 70 && !forceComplete) {
      return res.status(400).json({
        success: false,
        error: 'High fraud risk. Supervisor must review. Include forceComplete: true to override.',
        fraudFlags: { riskScore: fraud.riskScore, flags: fraud.flags },
      });
    }
    if (fraud.riskScore > 0) {
      await prisma.auditLog.create({
        data: {
          userId: req.user!.id,
          action: 'fraud_flagged',
          resource: 'sale',
          resourceId: sale.id,
          metadata: { parcelId: sale.parcelId, riskScore: fraud.riskScore, flags: fraud.flags, forceComplete: !!forceComplete },
        },
      });
    }

    // Tax deduction from sale proceeds: deduct outstanding tax before paying seller
    const outstandingTax = sale.parcel.taxRecords.reduce((s, r) => s + r.amountFcfa + (r.penaltyFcfa ?? 0), 0);
    const netToSeller = Math.max(0, sale.amountFcfa - outstandingTax);

    await prisma.$transaction(async (tx) => {
      await tx.parcel.update({
        where: { id: sale.parcelId },
        data: { ownerId: sale.buyerId, ownerWalletAddress: buyer.walletAddress ?? '', status: 'active' },
      });
      await tx.saleTransfer.update({
        where: { id: sale.id },
        data: { status: 'completed', completedAt: new Date() },
      });
      await tx.transaction.create({
        data: {
          parcelId: sale.parcelId,
          type: 'sale',
          status: 'completed',
          initiatorId: sale.sellerId,
          amountFcfa: sale.amountFcfa,
          metadata: { saleId: sale.id, buyerId: sale.buyerId, taxDeducted: outstandingTax, netToSeller },
        },
      });
      for (const tr of sale.parcel.taxRecords) {
        await tx.taxRecord.update({
          where: { id: tr.id },
          data: { status: 'paid', paidAt: new Date() },
        });
      }
    });

    const parcelId = sale.parcel.parcelId;
    const seller = await prisma.user.findUnique({ where: { id: sale.sellerId } });
    if (seller) sendSms(seller.phone, `CamLand: Vente terminée. Parcelle ${parcelId} transférée. Net: ${netToSeller} FCFA.`, 'sale_completed').catch(() => {});
    sendSms(buyer.phone, `CamLand: Achat terminé. Vous êtes propriétaire de la parcelle ${parcelId}.`, 'sale_completed').catch(() => {});

    res.json({
      success: true,
      message: 'Transfer completed',
      taxDeducted: outstandingTax,
      netToSeller,
    });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to complete' });
  }
});
