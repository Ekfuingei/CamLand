/**
 * Continuous satellite monitoring - compare imagery vs registered land use
 * Flags encroachment, construction on agricultural, boundary shifts
 */

import { prisma } from '@camland/database';
import { getSentinel2Image, detectParcelBoundaries } from '@camland/gis';

export type EncroachmentFlagType = 'construction_on_agricultural' | 'boundary_shift' | 'land_use_change';

export async function runSatelliteMonitoring(batchSize = 10): Promise<{ flagged: number; errors: number }> {
  let flagged = 0;
  let errors = 0;

  const parcels = await prisma.parcel.findMany({
    where: { status: 'active', landUse: { not: '' } },
    take: batchSize,
    orderBy: { updatedAt: 'desc' },
  });

  for (const parcel of parcels) {
    try {
      const geom = parcel.geometry as { type?: string; coordinates?: number[][][] };
      if (!geom?.coordinates?.[0]?.[0]) continue;

      const [lng, lat] = geom.coordinates[0][0];
      const center = { lat, lng };

      const tile = await getSentinel2Image({
        center,
        radiusMeters: 200,
        startDate: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        endDate: new Date().toISOString().slice(0, 10),
        cloudCoverMax: 15,
      });

      if (!tile?.url) continue;

      // Compare GEE-suggested boundaries with registered geometry
      const suggestions = await detectParcelBoundaries({ center, radiusMeters: 200 });
      if (suggestions.length === 0) continue;

      const suggested = suggestions[0];
      const regArea = parcel.areaSqm;
      const diffPct = regArea > 0 ? Math.abs((suggested.areaSqm - regArea) / regArea) : 0;
      const landUseMismatch = suggested.landUse && parcel.landUse &&
        !parcel.landUse.toLowerCase().includes(suggested.landUse.toLowerCase());

      if (diffPct < 0.2 && !landUseMismatch) continue;

      const existing = await prisma.satelliteEncroachmentFlag.findFirst({
        where: { parcelId: parcel.id, status: 'pending' },
      });
      if (existing) continue;

      const flagType = landUseMismatch && parcel.landUse.toLowerCase().includes('agricultural')
        ? 'construction_on_agricultural'
        : diffPct >= 0.3
          ? 'boundary_shift'
          : 'land_use_change';

      await prisma.satelliteEncroachmentFlag.create({
        data: {
          parcelId: parcel.id,
          flagType,
          notes: `Area diff: ${Math.round(diffPct * 100)}%. Registered: ${parcel.landUse}, detected: ${suggested.landUse}. Verify on ground.`,
          status: 'pending',
        },
      });
      flagged++;
    } catch (e) {
      console.error('[SatelliteMonitoring] Parcel', parcel.parcelId, e);
      errors++;
    }
  }

  return { flagged, errors };
}

