/**
 * Public verification - search parcels by ID, owner name, coordinates
 * No auth required. Basic status free; detailed reports require fee.
 */

import { Router } from 'express';
import crypto from 'crypto';
import { prisma } from '@camland/database';
import { VERIFICATION_FEES } from '@camland/fees';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const verificationRouter = Router();

verificationRouter.get('/parcel/:id', async (req, res) => {
  try {
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: req.params.id }, { parcelId: req.params.id }] },
      include: {
        owner: {
          select: {
            firstName: true,
            lastName: true,
            nationalId: true,
          },
        },
        taxRecords: { where: { status: 'pending' }, select: { year: true, amountFcfa: true } },
        disputes: { where: { status: { notIn: ['resolved'] } }, select: { status: true } },
      },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });

    const basic = {
      parcelId: parcel.parcelId,
      status: parcel.status,
      ownerName: `${parcel.owner.firstName} ${parcel.owner.lastName}`,
      hasDisputes: parcel.disputes.length > 0,
      hasOutstandingTax: parcel.taxRecords.length > 0,
      region: parcel.region,
      division: parcel.division,
      geometry: parcel.geometry,
    };
    res.json({ success: true, parcel: basic });
  } catch {
    res.status(500).json({ success: false, error: 'Search failed' });
  }
});

verificationRouter.get('/search', async (req, res) => {
  try {
    const q = (req.query.q as string)?.trim();
    if (!q || q.length < 2) return res.status(400).json({ success: false, error: 'Query too short' });

    const parcels = await prisma.parcel.findMany({
      where: {
        OR: [
          { parcelId: { contains: q, mode: 'insensitive' } },
          {
            owner: {
              OR: [
                { firstName: { contains: q, mode: 'insensitive' } },
                { lastName: { contains: q, mode: 'insensitive' } },
                { nationalId: { contains: q, mode: 'insensitive' } },
              ],
            },
          },
        ],
      },
      take: 20,
      select: {
        parcelId: true,
        status: true,
        region: true,
        division: true,
        owner: { select: { firstName: true, lastName: true } },
      },
    });
    res.json({ success: true, parcels });
  } catch {
    res.status(500).json({ success: false, error: 'Search failed' });
  }
});

verificationRouter.get('/fees', (_req, res) => {
  res.json({
    basic: VERIFICATION_FEES.BASIC,
    ownershipHistory: VERIFICATION_FEES.OWNERSHIP_HISTORY,
    legalStatusCert: VERIFICATION_FEES.LEGAL_STATUS_CERT,
    dueDiligence: VERIFICATION_FEES.DUE_DILIGENCE,
  });
});

/** Biometric verification - BUNEC integration */
verificationRouter.post('/biometric', async (req, res) => {
  try {
    const { verifyBiometric, verifyBiometricStub } = await import('@camland/verification');
    const useStub = !process.env.BUNEC_API_URL;
    const result = useStub
      ? await verifyBiometricStub(req.body)
      : await verifyBiometric(req.body);
    res.json({ success: true, ...result });
  } catch (e) {
    res.status(500).json({ success: false, error: String(e) });
  }
});

/** BUNEC citizen lookup - national ID validation */
verificationRouter.get('/bunec/:nationalId', async (req, res) => {
  try {
    const { lookupCitizen, lookupCitizenStub } = await import('@camland/verification');
    const useStub = !process.env.BUNEC_API_URL;
    const result = useStub
      ? await lookupCitizenStub(req.params.nationalId)
      : await lookupCitizen(req.params.nationalId);
    if (!result) return res.status(404).json({ success: false, error: 'Not found' });
    res.json({ success: true, citizen: result });
  } catch (e) {
    res.status(500).json({ success: false, error: String(e) });
  }
});

/** LandVerify secure QR: 5-min expiry, requires seller auth. Must be before /qr/:parcelId */
verificationRouter.post('/qr/generate', authenticate, requireRole('citizen'), async (req: AuthRequest, res) => {
  try {
    const { parcelId } = req.body as { parcelId: string };
    if (!parcelId) return res.status(400).json({ success: false, error: 'parcelId required' });
    const userId = req.user!.id;

    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: parcelId }, { parcelId }] },
      include: { owner: { select: { firstName: true, lastName: true } } },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });
    if (parcel.ownerId !== userId) return res.status(403).json({ success: false, error: 'Not parcel owner' });

    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    const baseUrl = process.env.PUBLIC_VERIFY_URL ?? process.env.API_URL ?? 'https://verify.camland.cm';

    await prisma.landVerifyToken.create({
      data: { token, parcelId: parcel.id, ownerId: parcel.ownerId, expiresAt },
    });

    res.json({
      success: true,
      qrPayload: {
        parcelId: parcel.parcelId,
        ownerName: `${parcel.owner.firstName} ${parcel.owner.lastName}`,
        status: parcel.status,
        trustGrade: parcel.trustGrade,
        verifyUrl: `${baseUrl}/verify?token=${token}`,
        expiresAt: expiresAt.toISOString(),
      },
    });
  } catch {
    res.status(500).json({ success: false, error: 'QR generation failed' });
  }
});

/** LandVerify QR: seller displays QR; buyer scans to verify (static URL, no expiry) */
verificationRouter.get('/qr/:parcelId', async (req, res) => {
  try {
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: req.params.parcelId }, { parcelId: req.params.parcelId }] },
      include: { owner: { select: { firstName: true, lastName: true } } },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });
    const baseUrl = process.env.PUBLIC_VERIFY_URL ?? process.env.API_URL ?? 'https://verify.camland.cm';
    res.json({
      success: true,
      qrPayload: {
        parcelId: parcel.parcelId,
        ownerName: `${parcel.owner.firstName} ${parcel.owner.lastName}`,
        status: parcel.status,
        trustGrade: parcel.trustGrade,
        verifyUrl: `${baseUrl}/verify?parcel=${parcel.parcelId}`,
        expiresAt: null,
      },
    });
  } catch {
    res.status(500).json({ success: false, error: 'QR payload failed' });
  }
});

/** LandVerify by token: validates 5-min token, returns parcel info */
verificationRouter.get('/verify', async (req, res) => {
  try {
    const token = req.query.token as string;
    if (!token) return res.status(400).json({ success: false, error: 'token required' });

    const record = await prisma.landVerifyToken.findUnique({
      where: { token },
      include: { parcel: { include: { owner: true, taxRecords: { where: { status: 'pending' } }, disputes: { where: { status: { notIn: ['resolved'] } } } } },
    });
    if (!record) return res.status(404).json({ success: false, error: 'Invalid or expired token' });
    if (new Date() > record.expiresAt) return res.status(410).json({ success: false, error: 'Token expired. Seller must generate a new QR.' });

    const p = record.parcel;
    res.json({
      success: true,
      parcel: {
        parcelId: p.parcelId,
        ownerName: `${p.owner.firstName} ${p.owner.lastName}`,
        status: p.status,
        trustGrade: p.trustGrade,
        region: p.region,
        division: p.division,
        hasDisputes: p.disputes.length > 0,
        hasOutstandingTax: p.taxRecords.length > 0,
        geometry: p.geometry,
      },
    });
  } catch {
    res.status(500).json({ success: false, error: 'Verification failed' });
  }
});
