/**
 * PostGIS spatial queries for CamLand
 * Run: CREATE EXTENSION IF NOT EXISTS postgis; on your PostgreSQL database
 * Requires a parcels table with geometry stored in PostGIS format.
 *
 * For Prisma + PostGIS: use raw SQL via $queryRaw with a view or
 * a separate PostGIS-enabled table. This module provides the query builders.
 */

import type { GeoJSONGeometry } from '@camland/types';

/**
 * Build WKT (Well-Known Text) from GeoJSON polygon for PostGIS
 */
export function geoJsonToWkt(geometry: GeoJSONGeometry): string {
  if (geometry.type !== 'Polygon') {
    throw new Error('Only Polygon geometry supported');
  }
  const coords = geometry.coordinates[0];
  if (!coords || coords.length < 4) {
    throw new Error('Invalid polygon coordinates');
  }
  const points = coords.map(([lng, lat]) => `${lng} ${lat}`).join(', ');
  return `POLYGON((${points}))`;
}

/**
 * PostGIS overlap detection query
 * Use with prisma.$queryRawUnsafe - requires PostGIS geometry column
 *
 * If using Prisma with JSON geometry, you have two options:
 * 1. Add a raw SQL migration that creates a view with ST_GeomFromGeoJSON
 * 2. Use a separate spatial table synced from parcels
 *
 * Example migration SQL:
 * ALTER TABLE "Parcel" ADD COLUMN IF NOT EXISTS geom geometry(Polygon, 4326);
 * UPDATE "Parcel" SET geom = ST_GeomFromGeoJSON(json_build_object('type', 'Polygon', 'coordinates', geometry::json->'coordinates')::text) WHERE geometry IS NOT NULL;
 * CREATE INDEX IF NOT EXISTS idx_parcel_geom ON "Parcel" USING GIST (geom);
 */
export const OVERLAP_QUERY = `
  SELECT p.id, p."parcelId"
  FROM "Parcel" p
  WHERE p.geom IS NOT NULL
    AND ST_Intersects(p.geom, ST_GeomFromGeoJSON($1))
    AND p.id != COALESCE($2, '')
`;

/**
 * Check overlap using PostGIS - returns overlapping parcel IDs
 * @param geometry GeoJSON polygon of new parcel
 * @param excludeParcelId Optional - exclude this parcel (for updates)
 */
export async function checkOverlap(
  prisma: { $queryRawUnsafe: (query: string, ...args: unknown[]) => Promise<unknown[]> },
  geometry: GeoJSONGeometry,
  excludeParcelId?: string
): Promise<{ id: string; parcelId: string }[]> {
  const geojson = JSON.stringify(geometry);
  const rows = await prisma.$queryRawUnsafe<{ id: string; parcelId: string }[]>(
    `
    SELECT p.id, p."parcelId"
    FROM "Parcel" p
    WHERE p.geom IS NOT NULL
      AND ST_Intersects(p.geom, ST_GeomFromGeoJSON($1::json))
      AND (p.id != $2 OR $2 IS NULL)
    `,
    geojson,
    excludeParcelId ?? null
  );
  return rows;
}

/**
 * SQL migration to add PostGIS geometry column to Parcel
 * Run this manually or via a Prisma migration
 */
export const POSTGIS_MIGRATION_SQL = `
-- Enable PostGIS
CREATE EXTENSION IF NOT EXISTS postgis;

-- Add geometry column (run after Prisma creates Parcel table)
ALTER TABLE "Parcel" ADD COLUMN IF NOT EXISTS geom geometry(Polygon, 4326);

-- Create index for spatial queries
CREATE INDEX IF NOT EXISTS idx_parcel_geom ON "Parcel" USING GIST (geom);

-- Trigger to sync geom from geometry JSON (run when geometry is updated)
CREATE OR REPLACE FUNCTION sync_parcel_geom()
RETURNS TRIGGER AS $$
BEGIN
  NEW.geom := ST_GeomFromGeoJSON(
    json_build_object(
      'type', 'Polygon',
      'coordinates', (NEW.geometry::json->'coordinates')
    )::text
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_sync_parcel_geom ON "Parcel";
CREATE TRIGGER trigger_sync_parcel_geom
  BEFORE INSERT OR UPDATE OF geometry ON "Parcel"
  FOR EACH ROW
  EXECUTE PROCEDURE sync_parcel_geom();

-- Backfill existing rows
UPDATE "Parcel" SET geom = ST_GeomFromGeoJSON(
  json_build_object('type', 'Polygon', 'coordinates', (geometry::json->'coordinates'))::text
) WHERE geometry IS NOT NULL AND geom IS NULL;
`;
