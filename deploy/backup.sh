#!/bin/sh
set -eu
stamp=$(date -u +%Y%m%d)
dest=${BACKUP_DIR:-/var/backups/safespace}
mkdir -p "$dest"
docker compose -f "$(dirname "$0")/docker-compose.yml" exec -T db \
  pg_dump -U safespace safespace | gzip > "$dest/safespace-$stamp.sql.gz"
echo "wrote $dest/safespace-$stamp.sql.gz"
