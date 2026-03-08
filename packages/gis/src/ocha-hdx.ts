/**
 * OCHA/HDX administrative boundaries for Cameroon
 * Human Data Exchange: https://data.humdata.org/dataset/cod-ab-cmr
 * geoBoundaries: https://www.geoboundaries.org/
 */

export interface AdminBoundaryLayer {
  name: string;
  title: string;
  level: 'region' | 'division' | 'subdivision';
  url: string;
  source: string;
}

const GEOBOUNDARIES_BASE = 'https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/CMR';

/**
 * Cameroon admin boundary layers - OCHA/HDX COD-AB dataset
 * Admin 1: 10 Regions, Admin 2: 58 Departments, Admin 3: 360 Arrondissements
 */
export const CAMEROON_ADMIN_LAYERS: AdminBoundaryLayer[] = [
  {
    name: 'cmr_adm1',
    title: 'Régions (Admin 1)',
    level: 'region',
    url: `${GEOBOUNDARIES_BASE}/ADM1/geoBoundaries-CMR-ADM1.geojson`,
    source: 'OCHA/HDX geoBoundaries',
  },
  {
    name: 'cmr_adm2',
    title: 'Départements (Admin 2)',
    level: 'division',
    url: `${GEOBOUNDARIES_BASE}/ADM2/geoBoundaries-CMR-ADM2.geojson`,
    source: 'OCHA/HDX geoBoundaries',
  },
  {
    name: 'cmr_adm3',
    title: 'Arrondissements (Admin 3)',
    level: 'subdivision',
    url: `${GEOBOUNDARIES_BASE}/ADM3/geoBoundaries-CMR-ADM3.geojson`,
    source: 'OCHA/HDX geoBoundaries',
  },
];

/**
 * Get GeoJSON URL for admin boundary layer
 */
export function getAdminBoundaryUrl(level: 'region' | 'division' | 'subdivision'): string {
  const layer = CAMEROON_ADMIN_LAYERS.find((l) => l.level === level);
  return layer?.url ?? '';
}

/**
 * Fetch admin boundary GeoJSON (for caching or direct use)
 */
export async function fetchAdminBoundary(level: 'region' | 'division' | 'subdivision'): Promise<GeoJSON.FeatureCollection | null> {
  const url = getAdminBoundaryUrl(level);
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return (await res.json()) as GeoJSON.FeatureCollection;
  } catch {
    return null;
  }
}
