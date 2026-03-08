/**
 * Lease workflow: create time-bound lease, tenant pays via mobile money
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { FEES } from '@camland/fees';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const leasesRouter = Router();

const createSchema = z.object({
  parcelId: z.string(),
  tenantNationalId: z.string(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  annualRentFcfa: z.number().positive(),
  paymentSchedule: z.enum(['monthly', 'annual']).default('annual'),
});

leasesRouter.post('/', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const body = createSchema.parse(req.body);
    const ownerId = req.user!.id;

    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: body.parcelId }, { parcelId: body.parcelId }] },
      include: { taxRecords: { where: { status: 'pending' } }, disputes: { where: { status: { notIn: ['resolved'] } } } },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });
    if (parcel.ownerId !== ownerId) return res.status(403).json({ success: false, error: 'Not owner' });
    if (parcel.taxRecords.length > 0) return res.status(400).json({ success: false, error: 'Outstanding tax' });
    if (parcel.disputes.length > 0) return res.status(400).json({ success: false, error: 'Active dispute' });

    const tenant = await prisma.user.findFirst({ where: { nationalId: body.tenantNationalId } });
    if (!tenant) return res.status(404).json({ success: false, error: 'Tenant not found' });

    const startDate = new Date(body.startDate);
    const endDate = new Date(body.endDate);
    if (endDate <= startDate) return res.status(400).json({ success: false, error: 'End date must be after start' });

    const years = Math.ceil((endDate.getTime() - startDate.getTime()) / (365 * 24 * 60 * 60 * 1000));
    const regFee = FEES.LEASE_PER_YEAR * years;

    const lease = await prisma.lease.create({
      data: {
        parcelId: parcel.id,
        ownerId,
        tenantId: tenant.id,
        startDate,
        endDate,
        annualRentFcfa: body.annualRentFcfa,
        paymentSchedule: body.paymentSchedule,
        status: 'active',
      },
    });

    res.status(201).json({
      success: true,
      lease: { id: lease.id, registrationFee: regFee },
      message: `Lease created. Pay ${regFee} FCFA registration fee.`,
    });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to create lease' });
  }
});
