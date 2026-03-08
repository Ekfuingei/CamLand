/**
 * GeoServer integration for WMS/WFS layers
 * CamLand parcels, satellite basemaps, community maps
 */

export interface GeoServerLayer {
  name: string;
  title: string;
  type: 'WMS' | 'WFS';
  workspace?: string;
}

/**
 * Get WMS GetMap URL for a layer
 */
export function getWmsUrl(
  baseUrl: string,
  layer: string,
  bbox: { minX: number; minY: number; maxX: number; maxY: number },
  width: number = 256,
  height: number = 256,
  workspace: string = 'camland'
): string {
  const params = new URLSearchParams({
    service: 'WMS',
    version: '1.3.0',
    request: 'GetMap',
    layers: `${workspace}:${layer}`,
    bbox: `${bbox.minX},${bbox.minY},${bbox.maxX},${bbox.maxY}`,
    width: String(width),
    height: String(height),
    crs: 'EPSG:4326',
    format: 'image/png',
    transparent: 'true',
  });
  return `${baseUrl}/wms?${params.toString()}`;
}

/**
 * Get WFS GetFeature URL for parcels in bbox
 */
export function getWfsUrl(
  baseUrl: string,
  layer: string,
  bbox: { minX: number; minY: number; maxX: number; maxY: number },
  workspace: string = 'camland'
): string {
  const params = new URLSearchParams({
    service: 'WFS',
    version: '2.0.0',
    request: 'GetFeature',
    typeName: `${workspace}:${layer}`,
    outputFormat: 'application/json',
    bbox: `${bbox.minX},${bbox.minY},${bbox.maxX},${bbox.maxY}`,
    srsName: 'EPSG:4326',
  });
  return `${baseUrl}/wfs?${params.toString()}`;
}

/**
 * Standard CamLand GeoServer layers
 */
export const CAMLAND_LAYERS: GeoServerLayer[] = [
  { name: 'parcels', title: 'Parcels', type: 'WMS', workspace: 'camland' },
  { name: 'parcels', title: 'Parcels', type: 'WFS', workspace: 'camland' },
  { name: 'community_maps', title: 'Community Maps', type: 'WMS', workspace: 'camland' },
  { name: 'sentinel_basemap', title: 'Sentinel-2 Basemap', type: 'WMS', workspace: 'camland' },
];
