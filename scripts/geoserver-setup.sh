#!/bin/bash
# GeoServer setup for CamLand parcels layer
# Run after GeoServer is up: docker-compose up -d geoserver
# Default: admin/geoserver at http://localhost:8080/geoserver (docker port 8080)

GEOSERVER_URL="${GEOSERVER_URL:-http://localhost:8080/geoserver}"
GEOSERVER_USER="${GEOSERVER_USER:-admin}"
GEOSERVER_PASS="${GEOSERVER_PASS:-geoserver}"
DATABASE_URL="${DATABASE_URL:-postgresql://camland:camland_dev@host.docker.internal:5432/camland}"

echo "Configuring GeoServer at $GEOSERVER_URL"

# Create workspace camland
curl -s -u "$GEOSERVER_USER:$GEOSERVER_PASS" -X POST -H "Content-Type: application/json" \
  -d '{"workspace":{"name":"camland"}}' \
  "$GEOSERVER_URL/rest/workspaces" 2>/dev/null || true

# Create PostGIS datastore
echo "Creating PostGIS datastore camland_db..."
curl -s -u "$GEOSERVER_USER:$GEOSERVER_PASS" -X POST -H "Content-Type: application/json" \
  -d '{
    "dataStore": {
      "name": "camland_db",
      "type": "PostGIS",
      "connectionParameters": {
        "entry": [
          {"@key":"host","$":"host.docker.internal"},
          {"@key":"port","$":"5432"},
          {"@key":"database","$":"camland"},
          {"@key":"user","$":"camland"},
          {"@key":"passwd","$":"camland_dev"},
          {"@key":"dbtype","$":"postgis"}
        ]
      }
    }
  }' \
  "$GEOSERVER_URL/rest/workspaces/camland/datastores" 2>/dev/null || true

# Publish parcels layer (uses geoserver_parcels view - run geoserver-publish-parcels.sql first)
echo "Publishing parcels layer..."
curl -s -u "$GEOSERVER_USER:$GEOSERVER_PASS" -X POST -H "Content-Type: application/json" \
  -d '{
    "featureType": {
      "name": "parcels",
      "nativeName": "geoserver_parcels",
      "title": "CamLand Parcels",
      "srs": "EPSG:4326",
      "nativeBoundingBox": {"minx": 8.5, "miny": 1.65, "maxx": 16.2, "maxy": 13.1},
      "latLonBoundingBox": {"minx": 8.5, "miny": 1.65, "maxx": 16.2, "maxy": 13.1}
    }
  }' \
  "$GEOSERVER_URL/rest/workspaces/camland/datastores/camland_db/featuretypes" 2>/dev/null || true

echo "GeoServer setup complete."
echo "WMS: $GEOSERVER_URL/camland/wms?service=WMS&version=1.1.0&request=GetMap&layers=camland:parcels"
echo "WFS: $GEOSERVER_URL/camland/wfs?service=WFS&version=2.0.0&request=GetFeature&typeName=camland:parcels"
