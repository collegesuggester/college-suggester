#!/usr/bin/env bash
# Nightly backup: the database and the uploaded images, to Cloudflare R2.
# Runs from the systemd timer (college-suggester-backup.timer) as the deploy
# user. Configuration lives in /etc/college-suggester/backup.env:
#   DATABASE_URL=postgresql://...          (same as production.env)
#   UPLOADS_DIR=/var/lib/college-suggester/uploads
#   RCLONE_REMOTE=r2:college-suggester-backups   (an rclone remote for R2)
#   KEEP_DAYS=30
set -euo pipefail
set -a; . /etc/college-suggester/backup.env; set +a

STAMP="$(date +%Y%m%d-%H%M%S)"
WORK="/var/lib/college-suggester/backups"
mkdir -p "$WORK"

echo "== Dumping the database"
# Custom format: compressed, and restorable table by table.
pg_dump --format=custom --no-owner --dbname="${DATABASE_URL%%\?*}" \
  --file="$WORK/db-$STAMP.dump"

echo "== Archiving the uploads"
tar -czf "$WORK/uploads-$STAMP.tar.gz" -C "$(dirname "$UPLOADS_DIR")" "$(basename "$UPLOADS_DIR")"

echo "== Uploading"
rclone copy "$WORK/db-$STAMP.dump" "$RCLONE_REMOTE/database/"
rclone copy "$WORK/uploads-$STAMP.tar.gz" "$RCLONE_REMOTE/uploads/"

echo "== Removing old copies (local: 3 days, remote: ${KEEP_DAYS:-30} days)"
find "$WORK" -type f -mtime +3 -delete
rclone delete "$RCLONE_REMOTE/database/" --min-age "${KEEP_DAYS:-30}d"
rclone delete "$RCLONE_REMOTE/uploads/" --min-age "${KEEP_DAYS:-30}d"

echo "Backup $STAMP done."
