-- PostGIS setup for CamLand
-- Run AFTER prisma migrate (creates Parcel table)
-- Usage: psql $DATABASE_URL -f packages/database/scripts/postgis-setup.sql

CREATE EXTENSION IF NOT EXISTS postgis;

ALTER TABLE "Parcel" ADD COLUMN IF NOT EXISTS geom geometry(Polygon, 4326);

CREATE INDEX IF NOT EXISTS idx_parcel_geom ON "Parcel" USING GIST (geom);

CREATE OR REPLACE FUNCTION sync_parcel_geom()
RETURNS TRIGGER AS $$
BEGIN
  NEW.geom := ST_GeomFromGeoJSON(
    json_build_object('type', 'Polygon', 'coordinates', (NEW.geometry::json->'coordinates'))::text
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_sync_parcel_geom ON "Parcel";
CREATE TRIGGER trigger_sync_parcel_geom
  BEFORE INSERT OR UPDATE OF geometry ON "Parcel"
  FOR EACH ROW
  EXECUTE PROCEDURE sync_parcel_geom();

UPDATE "Parcel" SET geom = ST_GeomFromGeoJSON(
  json_build_object('type', 'Polygon', 'coordinates', (geometry::json->'coordinates'))::text
) WHERE geometry IS NOT NULL AND geom IS NULL;
