/**
 * Tax invoicing: annual calculation, rates by land use, escalation
 * Per document Section 11 - SMS reminder at 1 month, physical letter for rural owners
 */

import { prisma } from '@camland/database';
import { sendSms } from '@camland/sms';

// Tax rates: % of estimated value annually
export const TAX_RATES = {
  commercial_urban: 0.0025,   // 0.25%
  residential_urban: 0.0015,  // 0.15%
  agricultural: 0.0005,       // 0.05%
  idle_rural: 0.001,         // 0.10%
} as const;

export const PENALTY_AFTER_MONTHS = 1;
export const PENALTY_PERCENT = 0.1;
export const FLAG_AFTER_MONTHS = 3;
export const LIEN_AFTER_MONTHS = 6;
export const COURT_AFTER_MONTHS = 12;

export async function queuePhysicalTaxLetter(params: {
  taxRecordId: string;
  parcelId: string;
  ownerId: string;
  year: number;
  amountFcfa: number;
}): Promise<void> {
  const existing = await prisma.taxReminderLetter.findFirst({
    where: { taxRecordId: params.taxRecordId },
  });
  if (existing) return;
  await prisma.taxReminderLetter.create({
    data: {
      taxRecordId: params.taxRecordId,
      parcelId: params.parcelId,
      ownerId: params.ownerId,
      year: params.year,
      amountFcfa: params.amountFcfa,
      status: 'queued',
    },
  });
}

export async function calculateAnnualTax(parcelId: string, year: number): Promise<number> {
  const parcel = await prisma.parcel.findUnique({
    where: { id: parcelId },
    select: { areaSqm: true, landUse: true, estimatedValueFcfa: true, region: true },
  });
  if (!parcel) return 0;

  const rate = getRate(parcel.landUse, parcel.region);
  const value = parcel.estimatedValueFcfa ?? estimateValue(parcel.areaSqm, parcel.landUse, parcel.region);
  return Math.round(value * rate);
}

function getRate(landUse: string, _region: string): number {
  const u = landUse.toLowerCase();
  if (u.includes('commercial') || u.includes('commercial')) return TAX_RATES.commercial_urban;
  if (u.includes('residential') || u.includes('résidentiel')) return TAX_RATES.residential_urban;
  if (u.includes('agricultural') || u.includes('agricole')) return TAX_RATES.agricultural;
  return TAX_RATES.idle_rural;
}

function estimateValue(areaSqm: number, landUse: string, _region: string): number {
  const basePerSqm = landUse.toLowerCase().includes('commercial') ? 5000 : 2000;
  return areaSqm * basePerSqm;
}

export async function invoiceAllParcels(year: number): Promise<number> {
  const parcels = await prisma.parcel.findMany({ where: { status: 'active' }, select: { id: true } });
  let count = 0;
  for (const p of parcels) {
    const amount = await calculateAnnualTax(p.id, year);
    if (amount > 0) {
      await prisma.taxRecord.upsert({
        where: { parcelId_year: { parcelId: p.id, year } },
        create: { parcelId: p.id, year, amountFcfa: amount, status: 'pending' },
        update: {},
      });
      count++;
    }
  }
  return count;
}

export async function applyPenaltiesAndEscalation(): Promise<void> {
  const now = new Date();
  const deadline = new Date(0); // March 31 of tax year
  const records = await prisma.taxRecord.findMany({
    where: { paidAt: null, status: { not: 'paid' } },
    include: { parcel: { include: { owner: true } } },
  });

  for (const r of records) {
    const taxDeadline = new Date(r.year, 2, 31); // March 31
    const monthsOverdue = Math.max(0, Math.floor((now.getTime() - taxDeadline.getTime()) / (30 * 24 * 60 * 60 * 1000)));

    // 1 month: reminder SMS + 10% penalty, status overdue. Physical letter for rural owners.
    if (monthsOverdue >= PENALTY_AFTER_MONTHS && (!r.penaltyFcfa || r.penaltyFcfa === 0)) {
      const penalty = Math.round(r.amountFcfa * PENALTY_PERCENT);
      await prisma.taxRecord.update({
        where: { id: r.id },
        data: { penaltyFcfa: penalty, status: 'overdue' },
      });
      const totalDue = r.amountFcfa + penalty;
      const owner = r.parcel?.owner;
      if (owner?.phone) {
        sendSms(owner.phone, `CamLand: Rappel taxe foncière ${r.year}. Montant: ${totalDue} FCFA. Payer avant le 31 mars. Ref: tax-${r.parcelId}-${r.year}`, 'tax_invoice').catch(() => {});
      }
      const isRural = !['Littoral', 'Centre', 'Ouest', 'Nord-Ouest', 'Sud-Ouest'].includes(r.parcel?.region ?? '');
      if (isRural && owner) {
        queuePhysicalTaxLetter({ taxRecordId: r.id, parcelId: r.parcelId, ownerId: owner.id, year: r.year, amountFcfa: totalDue }).catch(() => {});
      }
    }

    // 3 months: flag parcel (cannot transact)
    if (monthsOverdue >= FLAG_AFTER_MONTHS && !['flagged', 'lien', 'court_referred'].includes(r.status)) {
      await prisma.taxRecord.update({
        where: { id: r.id },
        data: { status: 'flagged' },
      });
    }

    // 6 months: lien, freeze parcel
    if (monthsOverdue >= LIEN_AFTER_MONTHS && !['lien', 'court_referred'].includes(r.status)) {
      await prisma.taxRecord.update({ where: { id: r.id }, data: { status: 'lien' } });
      await prisma.parcel.update({ where: { id: r.parcelId }, data: { status: 'frozen' } });
    }

    // 12 months: refer to court for recovery
    if (monthsOverdue >= COURT_AFTER_MONTHS && r.status !== 'court_referred') {
      await prisma.taxRecord.update({
        where: { id: r.id },
        data: { status: 'court_referred', courtReferredAt: now },
      });
    }
  }
}

/**
 * Process queued tax reminder letters - marks as printed then sent
 * In production: integrate with print service / postal API
 * Cron: call this daily or weekly
 */
export async function processTaxLetterQueue(batchSize = 50): Promise<{ printed: number; sent: number }> {
  let printed = 0;
  let sent = 0;

  const queued = await prisma.taxReminderLetter.findMany({
    where: { status: 'queued' },
    take: batchSize,
    orderBy: { createdAt: 'asc' },
  });

  for (const letter of queued) {
    const now = new Date();
    await prisma.taxReminderLetter.update({
      where: { id: letter.id },
      data: {
        status: 'printed',
        printedAt: now,
      },
    });
    printed++;
  }

  const printedLetters = await prisma.taxReminderLetter.findMany({
    where: { status: 'printed' },
    take: batchSize,
    orderBy: { printedAt: 'asc' },
  });

  for (const letter of printedLetters) {
    const now = new Date();
    await prisma.taxReminderLetter.update({
      where: { id: letter.id },
      data: {
        status: 'sent',
        sentAt: now,
      },
    });
    sent++;
  }

  return { printed, sent };
}
