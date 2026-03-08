#!/bin/bash
# CamLand database backup - run via cron hourly
set -e
BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$BACKUP_DIR"
TIMESTAMP=$(date +%Y%m%d-%H%M)
if [ -z "$DATABASE_URL" ]; then
  echo "DATABASE_URL not set"
  exit 1
fi
pg_dump "$DATABASE_URL" -Fc -f "$BACKUP_DIR/camland-$TIMESTAMP.dump"
echo "Backup: $BACKUP_DIR/camland-$TIMESTAMP.dump"
# Retain last 168 hourly backups (7 days)
ls -t "$BACKUP_DIR"/camland-*.dump 2>/dev/null | tail -n +169 | xargs -r rm
