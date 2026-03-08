/**
 * GIS export for QGIS - GeoJSON, GeoPackage-compatible formats
 * QGIS can load these URLs directly or import exported files
 */

import { Router } from 'express';
import { prisma } from '@camland/database';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const gisExportRouter = Router();

/** Export parcels as GeoJSON - QGIS compatible */
gisExportRouter.get('/parcels.geojson', authenticate, requireRole('citizen', 'ministry_officer', 'field_agent', 'admin'), async (req: AuthRequest, res) => {
  try {
    const region = req.query.region as string | undefined;
    const division = req.query.division as string | undefined;
    const parcels = await prisma.parcel.findMany({
      where: {
        ...(region && { region }),
        ...(division && { division }),
      },
      include: { owner: { select: { firstName: true, lastName: true } } },
      take: 5000,
    });

    const features = parcels.map((p) => ({
      type: 'Feature',
      geometry: p.geometry,
      properties: {
        parcelId: p.parcelId,
        owner: `${p.owner.firstName} ${p.owner.lastName}`,
        status: p.status,
        region: p.region,
        division: p.division,
        areaSqm: p.areaSqm,
        landUse: p.landUse,
      },
    }));

    res.setHeader('Content-Type', 'application/geo+json');
    res.setHeader('Content-Disposition', 'attachment; filename="camland-parcels.geojson"');
    res.json({
      type: 'FeatureCollection',
      features,
      crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } },
    });
  } catch {
    res.status(500).json({ success: false, error: 'Export failed' });
  }
});

/** Export single parcel GeoJSON for QGIS */
gisExportRouter.get('/parcel/:id.geojson', authenticate, async (req: AuthRequest, res) => {
  try {
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: req.params.id }, { parcelId: req.params.id }] },
      include: { owner: { select: { firstName: true, lastName: true } } },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });

    const feature = {
      type: 'Feature',
      geometry: parcel.geometry,
      properties: {
        parcelId: parcel.parcelId,
        owner: `${parcel.owner.firstName} ${parcel.owner.lastName}`,
        status: parcel.status,
        region: parcel.region,
        division: parcel.division,
        areaSqm: parcel.areaSqm,
      },
    };

    res.setHeader('Content-Type', 'application/geo+json');
    res.json({ type: 'FeatureCollection', features: [feature] });
  } catch {
    res.status(500).json({ success: false, error: 'Export failed' });
  }
});
