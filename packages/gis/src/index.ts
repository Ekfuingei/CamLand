/**
 * CamLand GIS Utilities
 * Overlap detection, geometry validation, coordinate helpers
 */

import type { GeoJSONGeometry } from '@camland/types';

/**
 * Check if two polygons overlap (simplified 2D bounding box check)
 * For production, use PostGIS ST_Intersects with actual geometry
 */
export function boundingBoxesOverlap(
  coords1: number[][][],
  coords2: number[][][]
): boolean {
  const [min1, max1] = getBoundingBox(coords1);
  const [min2, max2] = getBoundingBox(coords2);

  return !(
    max1[0] < min2[0] ||
    max2[0] < min1[0] ||
    max1[1] < min2[1] ||
    max2[1] < min1[1]
  );
}

function getBoundingBox(coords: number[][][]): [number[], number[]] {
  let minLng = Infinity,
    minLat = Infinity,
    maxLng = -Infinity,
    maxLat = -Infinity;

  for (const ring of coords) {
    for (const [lng, lat] of ring) {
      minLng = Math.min(minLng, lng);
      minLat = Math.min(minLat, lat);
      maxLng = Math.max(maxLng, lng);
      maxLat = Math.max(maxLat, lat);
    }
  }

  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

/**
 * Calculate approximate area of a polygon using Shoelace formula (in sq meters)
 * Uses WGS84 - for accurate area use PostGIS ST_Area with geography
 */
export function approximateAreaSqm(coords: number[][][]): number {
  const ring = coords[0] ?? [];
  if (ring.length < 3) return 0;

  let area = 0;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += ring[i][0] * ring[j][1];
    area -= ring[j][0] * ring[i][1];
  }
  area = Math.abs(area) / 2;

  // Rough conversion: 1 degree ≈ 111km at equator, adjust for latitude
  const avgLat = ring.reduce((s, p) => s + p[1], 0) / n;
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos((avgLat * Math.PI) / 180);
  return area * mPerDegLat * mPerDegLng;
}

/**
 * Validate GeoJSON polygon structure
 */
export function isValidPolygon(geometry: GeoJSONGeometry): boolean {
  if (geometry.type !== 'Polygon') return false;
  const coords = geometry.coordinates;
  if (!Array.isArray(coords) || coords.length === 0) return false;
  const ring = coords[0];
  if (!Array.isArray(ring) || ring.length < 4) return false;
  // First and last point must be equal (closed ring)
  const first = ring[0];
  const last = ring[ring.length - 1];
  return first[0] === last[0] && first[1] === last[1];
}

export * from './earth-engine.js';
export * from './geoserver.js';
export * from './satellite-analysis.js';
export * from './postgis.js';
export * from './ocha-hdx.js';
