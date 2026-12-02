#!/usr/bin/env bash
# Nightly backup: the database and the uploaded images. Runs from the systemd
# timer (college-suggester-backup.timer) as the deploy user.
#
# Always kept on the server, in /var/lib/college-suggester/backups (readable by
# the deploy user only: the database holds students' enquiries). That covers
# mistakes (a bad import, a deleted record); it does not cover losing the
# server, so also copy them off it as soon as there is somewhere to copy to:
# set RCLONE_REMOTE in the optional /etc/college-suggester/backup.env
# (root:deploy, mode 640):
#   RCLONE_REMOTE=r2:college-suggester-backups   # an rclone remote, e.g. Cloudflare R2
#   KEEP_DAYS=30                                 # how long the off-server copies live
#   LOCAL_KEEP_DAYS=14                           # on the server (default 14, or 3 with a remote)
# The database address and uploads folder come from production.env.
set -euo pipefail
umask 077
# Wherever it's started from (find fails if it can't return to a folder the
# deploy user can't enter, such as root's home when run by hand with sudo).
cd /
set -a
. /etc/college-suggester/production.env
[ -r /etc/college-suggester/backup.env ] && . /etc/college-suggester/backup.env
set +a
RCLONE_REMOTE="${RCLONE_REMOTE:-}"
if [ -n "$RCLONE_REMOTE" ]; then LOCAL_KEEP_DAYS="${LOCAL_KEEP_DAYS:-3}"; else LOCAL_KEEP_DAYS="${LOCAL_KEEP_DAYS:-14}"; fi

STAMP="$(date +%Y%m%d-%H%M%S)"
WORK="/var/lib/college-suggester/backups"
mkdir -p "$WORK"
chmod 700 "$WORK"

echo "== Dumping the database"
# Custom format: compressed, and restorable table by table.
pg_dump --format=custom --no-owner --dbname="${DATABASE_URL%%\?*}" \
  --file="$WORK/db-$STAMP.dump.partial"
# A dump that can't be listed can't be restored: fail loudly now, not on the
# day it's needed.
pg_restore --list "$WORK/db-$STAMP.dump.partial" >/dev/null
mv "$WORK/db-$STAMP.dump.partial" "$WORK/db-$STAMP.dump"

echo "== Archiving the uploads"
tar -czf "$WORK/uploads-$STAMP.tar.gz.partial" -C "$(dirname "$UPLOADS_DIR")" "$(basename "$UPLOADS_DIR")"
mv "$WORK/uploads-$STAMP.tar.gz.partial" "$WORK/uploads-$STAMP.tar.gz"

if [ -n "$RCLONE_REMOTE" ]; then
  echo "== Copying off the server to $RCLONE_REMOTE"
  rclone copy "$WORK/db-$STAMP.dump" "$RCLONE_REMOTE/database/"
  rclone copy "$WORK/uploads-$STAMP.tar.gz" "$RCLONE_REMOTE/uploads/"
  rclone delete "$RCLONE_REMOTE/database/" --min-age "${KEEP_DAYS:-30}d"
  rclone delete "$RCLONE_REMOTE/uploads/" --min-age "${KEEP_DAYS:-30}d"
else
  echo "== No off-server copy (RCLONE_REMOTE not set): kept on this server only"
fi

echo "== Removing copies on the server older than $LOCAL_KEEP_DAYS days"
find "$WORK" -type f \( -name 'db-*' -o -name 'uploads-*' \) -mtime +"$LOCAL_KEEP_DAYS" -delete

echo "Backup $STAMP done: $(du -h "$WORK/db-$STAMP.dump" | cut -f1) database, $(du -h "$WORK/uploads-$STAMP.tar.gz" | cut -f1) uploads."
