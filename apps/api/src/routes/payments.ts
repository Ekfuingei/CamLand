/**
 * Payment routes - initiate mobile money, webhook callback
 */

import { Router } from 'express';
import { z } from 'zod';
import { initiatePayment, getPaymentStatus } from '@camland/payments';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const paymentsRouter = Router();

const initiateSchema = z.object({
  amountFcfa: z.number().positive(),
  phone: z.string().min(9),
  reference: z.string().min(1),
  description: z.string(),
  provider: z.enum(['mtn_momo', 'orange_money']).optional(),
});

paymentsRouter.post('/initiate', authenticate, requireRole('citizen', 'ministry_officer', 'notary'), async (req: AuthRequest, res) => {
  try {
    const body = initiateSchema.parse(req.body);
    const result = await initiatePayment({
      ...body,
      provider: body.provider ?? 'mtn_momo',
    });
    res.json(result);
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ success: false, error: e.errors });
    }
    res.status(500).json({ success: false, error: 'Payment initiation failed' });
  }
});

paymentsRouter.get('/status/:reference', authenticate, async (req: AuthRequest, res) => {
  try {
    const status = await getPaymentStatus(req.params.reference);
    res.json({ reference: req.params.reference, status });
  } catch {
    res.status(500).json({ success: false, error: 'Status check failed' });
  }
});

/** Payment webhook - MTN/Orange call on payment success. Triggers tax clearance, revenue split. */
paymentsRouter.post('/webhook', async (req, res) => {
  res.status(200).send('OK');
  try {
    const { reference, status, amountFcfa } = req.body as { reference?: string; status?: string; amountFcfa?: number };
    if (status !== 'success' && status !== 'completed') return;
    if (!reference) return;

    const { prisma } = await import('@camland/database');
    const { splitTaxPayment, splitRegistrationFee } = await import('@camland/fees');

    if (reference.startsWith('tax-')) {
      const [, parcelId, year] = reference.split('-');
      const record = await prisma.taxRecord.findFirst({
        where: { parcelId, year: parseInt(year, 10) },
      });
      if (record && record.status !== 'paid') {
        await prisma.taxRecord.update({
          where: { id: record.id },
          data: { status: 'paid', paidAt: new Date() },
        });
      }
    }
    if (reference.startsWith('reg-') || reference.startsWith('transfer-')) {
      const split = splitRegistrationFee(amountFcfa ?? 0);
      await prisma.auditLog.create({
        data: { action: 'revenue_split', resource: 'payment', resourceId: reference, metadata: split as object },
      });
      const { distributeRevenueOnChain } = await import('../services/revenue-split.js');
      const onChain = await distributeRevenueOnChain(reference, amountFcfa ?? 0);
      if (onChain.success && onChain.txHash) {
        await prisma.auditLog.create({
          data: { action: 'revenue_split_onchain', resource: 'payment', resourceId: reference, metadata: { txHash: onChain.txHash } as object },
        });
      }
    }
    if (reference.startsWith('dispute-')) {
      await prisma.paymentRecord.upsert({
        where: { reference },
        create: { reference, amountFcfa: amountFcfa ?? 5000, purpose: 'dispute_filing', status: 'completed', confirmedAt: new Date() },
        update: { status: 'completed', confirmedAt: new Date() },
      });
    }
  } catch {
    // Log but don't fail webhook
  }
});
