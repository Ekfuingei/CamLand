/**
 * Tax routes: invoice, pay, clearance, DGI dashboard
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { splitTaxPayment } from '@camland/fees';
import { initiatePayment } from '@camland/payments';
import {
  calculateAnnualTax,
  invoiceAllParcels,
  applyPenaltiesAndEscalation,
  processTaxLetterQueue,
} from '../services/taxInvoicing.js';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const taxRouter = Router();

taxRouter.post('/invoice-all', authenticate, requireRole('admin', 'ministry_officer'), async (req: AuthRequest, res) => {
  try {
    const { year } = (req.body as { year?: number }) ?? {};
    const y = year ?? new Date().getFullYear();
    const count = await invoiceAllParcels(y);
    res.json({ success: true, invoiced: count, year: y });
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : 'Failed' });
  }
});

taxRouter.post('/apply-penalties', authenticate, requireRole('admin', 'ministry_officer'), async (_req, res) => {
  try {
    await applyPenaltiesAndEscalation();
    res.json({ success: true, message: 'Penalties applied' });
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : 'Failed' });
  }
});

/** Process queued physical tax letters (print/send) - for cron or manual run */
taxRouter.post('/process-letters', authenticate, requireRole('admin', 'ministry_officer'), async (req: AuthRequest, res) => {
  try {
    const { batchSize } = (req.body as { batchSize?: number }) ?? {};
    const result = await processTaxLetterQueue(batchSize ?? 50);
    res.json({ success: true, ...result });
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : 'Failed' });
  }
});

taxRouter.get('/parcel/:parcelId', async (req, res) => {
  try {
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: req.params.parcelId }, { parcelId: req.params.parcelId }] },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });
    const records = await prisma.taxRecord.findMany({
      where: { parcelId: parcel.id },
      orderBy: { year: 'desc' },
    });
    res.json({ success: true, records });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to fetch' });
  }
});

taxRouter.post('/pay', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const { parcelId, year, phone, provider } = z
      .object({
        parcelId: z.string(),
        year: z.number(),
        phone: z.string().optional(),
        provider: z.enum(['mtn_momo', 'orange_money', 'bank_transfer']).optional(),
      })
      .parse(req.body);

    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: parcelId }, { parcelId }] },
      include: { owner: true, taxRecords: true },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });
    if (parcel.ownerId !== req.user!.id) return res.status(403).json({ success: false, error: 'Not owner' });

    const record = await prisma.taxRecord.findUnique({
      where: { parcelId_year: { parcelId: parcel.id, year } },
    });
    if (!record || record.status === 'paid') return res.status(400).json({ success: false, error: 'No unpaid tax' });

    const amount = record.amountFcfa + (record.penaltyFcfa ?? 0);
    const ref = `tax-${parcel.id}-${year}-${Date.now()}`;
    const result = await initiatePayment({
      amountFcfa: amount,
      phone: phone || parcel.owner.phone,
      reference: ref,
      description: `Taxe foncière ${year} - ${parcel.parcelId}`,
      provider,
    });

    if (result.status === 'completed') {
      await prisma.taxRecord.update({
        where: { id: record.id },
        data: { paidAt: new Date(), status: 'paid' },
      });
    }

    res.json({
      success: true,
      paymentRef: ref,
      amount,
      status: result.status,
      message: result.status === 'pending' ? 'Pay via Mobile Money. Receipt on confirmation.' : 'Paid',
    });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to pay' });
  }
});

taxRouter.get('/dgi/dashboard', authenticate, requireRole('ministry_officer', 'admin'), async (_req, res) => {
  try {
    const year = new Date().getFullYear();
    const [totalBilled, totalPaid, pending, lien] = await Promise.all([
      prisma.taxRecord.aggregate({ where: { year }, _sum: { amountFcfa: true }, _count: true }),
      prisma.taxRecord.aggregate({ where: { year, status: 'paid' }, _sum: { amountFcfa: true }, _count: true }),
      prisma.taxRecord.count({ where: { year, status: { in: ['pending', 'overdue'] } } }),
      prisma.taxRecord.count({ where: { year, status: 'lien' } }),
    ]);

    const billed = totalBilled._sum.amountFcfa ?? 0;
    const paid = totalPaid._sum.amountFcfa ?? 0;
    res.json({
      success: true,
      year,
      totalBilled: billed,
      totalPaid: paid,
      collectionRate: billed > 0 ? Math.round((paid / billed) * 100) : 0,
      pendingCount: pending,
      lienCount: lien,
    });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to fetch dashboard' });
  }
});
