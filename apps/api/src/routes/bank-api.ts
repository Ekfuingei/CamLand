/**
 * Bank API - mortgage checks for financial institutions
 * Open API for banks; auth via X-API-Key (BankApiKey)
 */

import { Router, Request, Response } from 'express';
import { prisma } from '@camland/database';
import bcrypt from 'bcryptjs';

export const bankApiRouter = Router();

async function authenticateBank(req: Request, res: Response): Promise<{ bankId: string } | null> {
  const apiKey = req.headers['x-api-key'] as string;
  if (!apiKey) {
    res.status(401).json({ error: 'X-API-Key required' });
    return null;
  }
  const banks = await prisma.bankApiKey.findMany();
  for (const b of banks) {
    const ok = await bcrypt.compare(apiKey, b.apiKeyHash);
    if (ok) return { bankId: b.bankId };
  }
  res.status(401).json({ error: 'Invalid API key' });
  return null;
}

/** Mortgage check - parcel status, encumbrances, tax clearance */
bankApiRouter.get('/parcel/:parcelId/mortgage-check', async (req, res) => {
  const auth = await authenticateBank(req, res);
  if (!auth) return;

  try {
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ parcelId: req.params.parcelId }, { id: req.params.parcelId }] },
      include: {
        owner: { select: { firstName: true, lastName: true, nationalId: true } },
        taxRecords: { where: { status: { not: 'paid' } } },
        disputes: { where: { status: { notIn: ['resolved'] } } },
        mortgages: { where: { status: 'active' } },
      },
    });
    if (!parcel) {
      return res.status(404).json({ error: 'Parcel not found' });
    }

    const hasOutstandingTax = parcel.taxRecords.length > 0;
    const hasActiveDispute = parcel.disputes.length > 0;
    const hasActiveMortgage = parcel.mortgages.length > 0;
    const eligibleForMortgage =
      parcel.status === 'active' &&
      !hasOutstandingTax &&
      !hasActiveDispute &&
      parcel.trustGrade !== 'E';

    res.json({
      parcelId: parcel.parcelId,
      ownerName: `${parcel.owner.firstName} ${parcel.owner.lastName}`,
      status: parcel.status,
      trustGrade: parcel.trustGrade,
      hasOutstandingTax,
      hasActiveDispute,
      hasActiveMortgage,
      eligibleForMortgage,
      areaSqm: parcel.areaSqm,
      region: parcel.region,
      division: parcel.division,
    });
  } catch {
    res.status(500).json({ error: 'Mortgage check failed' });
  }
});
