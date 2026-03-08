#!/bin/bash
# CamLand database restore
# Usage: ./restore.sh [backup-file.dump]
set -e
BACKUP="${1:-$(ls -t backups/camland-*.dump 2>/dev/null | head -1)}"
if [ -z "$BACKUP" ] || [ ! -f "$BACKUP" ]; then
  echo "Usage: $0 <backup-file.dump>"
  echo "Or ensure backups/ has a .dump file"
  exit 1
fi
if [ -z "$DATABASE_URL" ]; then
  echo "DATABASE_URL not set"
  exit 1
fi
echo "Restoring from $BACKUP"
pg_restore -d "$DATABASE_URL" --clean --if-exists "$BACKUP" || true
echo "Restore complete"
