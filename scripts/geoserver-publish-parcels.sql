-- GeoServer parcel layer: PostGIS view for CamLand parcels
-- Run in PostgreSQL after PostGIS extension is enabled
-- CREATE EXTENSION IF NOT EXISTS postgis;

-- View that converts parcel geometry JSON to PostGIS geometry for GeoServer
CREATE OR REPLACE VIEW geoserver_parcels AS
SELECT
  p.id,
  p."parcelId",
  p."ownerId",
  p."areaSqm",
  p."titleType",
  p.status,
  p."trustGrade",
  p.region,
  p.division,
  p."landUse",
  ST_GeomFromGeoJSON(
    json_build_object(
      'type', (p.geometry->>'type')::text,
      'coordinates', (p.geometry->'coordinates')::json
    )::text
  )::geometry(Polygon, 4326) AS geom
FROM "Parcel" p
WHERE p.geometry IS NOT NULL
  AND p.geometry->>'type' = 'Polygon'
  AND jsonb_array_length(COALESCE((p.geometry->'coordinates')::jsonb, '[]'::jsonb)) > 0;

-- Grant GeoServer/camland user read access
-- GRANT SELECT ON geoserver_parcels TO camland;
