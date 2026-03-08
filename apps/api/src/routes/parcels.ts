import { Router } from 'express';
import { prisma } from '@camland/database';
import { z } from 'zod';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';
import { boundingBoxesOverlap, checkOverlap } from '@camland/gis';

export const parcelsRouter = Router();

// Public: list parcels (paginated), get single parcel
// Protected: create parcel (citizen, ministry_officer, field_agent)

const createParcelSchema = z.object({
  ownerId: z.string(),
  ownerWalletAddress: z.string(),
  geometry: z.object({
    type: z.literal('Polygon'),
    coordinates: z.array(z.array(z.array(z.number()))),
  }),
  areaSqm: z.number().positive(),
  titleType: z.enum(['freehold', 'leasehold', 'customary']),
  region: z.string(),
  division: z.string(),
  subdivision: z.string(),
  arrondissement: z.string(),
  landUse: z.string(),
  ipfsDocumentHash: z.string().optional(),
});

// Generate parcel ID: CM-{REGION}-{DIVISION}-{SEQ}
function generateParcelId(region: string, division: string): string {
  const prefix = `CM-${region.slice(0, 3).toUpperCase()}-${division.slice(0, 3).toUpperCase()}`;
  const seq = Math.floor(Math.random() * 999999)
    .toString()
    .padStart(6, '0');
  return `${prefix}-${seq}`;
}

parcelsRouter.get('/', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize as string) || 20));
    const skip = (page - 1) * pageSize;
    const ownerId = req.query.ownerId as string | undefined;
    const status = req.query.status as string | undefined;

    const where: Record<string, unknown> = {};
    if (ownerId) where.ownerId = ownerId;
    if (status) where.status = status;

    const [parcels, total] = await Promise.all([
      prisma.parcel.findMany({
        where,
        skip,
        take: pageSize,
        include: { owner: { select: { firstName: true, lastName: true, nationalId: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.parcel.count({ where }),
    ]);

    res.json({
      items: parcels,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch parcels',
    });
  }
});

parcelsRouter.get('/:id', async (req, res) => {
  try {
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: req.params.id }, { parcelId: req.params.id }] },
      include: {
        owner: { select: { firstName: true, lastName: true, nationalId: true, email: true, phone: true } },
        taxRecords: { where: { status: 'pending' } },
        disputes: { where: { status: { notIn: ['resolved'] } } },
      },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });
    res.json(parcel);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch parcel',
    });
  }
});

parcelsRouter.post('/', authenticate, requireRole('citizen', 'ministry_officer', 'field_agent'), async (req: AuthRequest, res) => {
  try {
    const body = createParcelSchema.parse(req.body);
    const geometryHash = Buffer.from(JSON.stringify(body.geometry)).toString('base64').slice(0, 64);
    const parcelId = generateParcelId(body.region, body.division);

    // Overlap detection: bounding box first, then PostGIS if available (precise geometry check)
    const existing = await prisma.parcel.findMany({
      where: { region: body.region, division: body.division },
      select: { geometry: true },
    });
    const newCoords = body.geometry.coordinates;
    for (const p of existing) {
      const geom = p.geometry as { coordinates?: number[][][] };
      if (geom?.coordinates && boundingBoxesOverlap(newCoords, geom.coordinates)) {
        return res.status(400).json({
          success: false,
          error: 'Parcel overlaps with existing registered parcel. Please verify boundaries.',
        });
      }
    }
    // PostGIS overlap check (when geom column exists) - catches overlaps bounding box may miss
    try {
      const overlaps = await checkOverlap(prisma, body.geometry);
      if (overlaps.length > 0) {
        return res.status(400).json({
          success: false,
          error: 'Parcel overlaps with existing registered parcel. Please verify boundaries.',
        });
      }
    } catch {
      // PostGIS not set up or geom column missing - bounding box check above is sufficient
    }

    const parcel = await prisma.parcel.create({
      data: {
        ...body,
        parcelId,
        geometryHash,
        geometry: body.geometry as object,
        status: 'active',
        trustGrade: 'D',
      },
      include: { owner: { select: { firstName: true, lastName: true } } },
    });

    // Mint on-chain when blockchain is configured
    try {
      const { mintParcelOnChain } = await import('../services/parcel-mint.js');
      const result = await mintParcelOnChain(
        body.ownerWalletAddress,
        parcelId,
        geometryHash,
        body.titleType
      );
      if (result.success && result.tokenId) {
        await prisma.parcel.update({
          where: { id: parcel.id },
          data: { blockchainTokenId: result.tokenId },
        });
        (parcel as { blockchainTokenId?: string }).blockchainTokenId = result.tokenId;
      }
    } catch {
      // Blockchain mint optional - parcel remains valid in DB
    }

    res.status(201).json(parcel);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ success: false, error: error.errors });
    }
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create parcel',
    });
  }
});
