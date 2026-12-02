#!/usr/bin/env bash
# Restores a backup into a database. Read deploy/README.md ("Restore runbook")
# first. It defaults to a SCRATCH database, so a restore can be rehearsed
# without touching the live one.
#
#   restore.sh <db-dump-file> [uploads-archive]              # into college_suggester_restore
#   TARGET_DB=college_suggester restore.sh <dump> <uploads>   # the real thing (asks first)
set -euo pipefail

DUMP="${1:?path to a db-*.dump file}"
UPLOADS_ARCHIVE="${2:-}"
TARGET_DB="${TARGET_DB:-college_suggester_restore}"

if [ "$TARGET_DB" = "college_suggester" ]; then
  echo "This REPLACES the live database. Stop the site first:"
  echo "  sudo systemctl stop college-suggester"
  read -r -p "Type the word RESTORE to continue: " answer
  [ "$answer" = "RESTORE" ] || { echo "Cancelled."; exit 1; }
fi

echo "== Recreating $TARGET_DB"
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS \"$TARGET_DB\";"
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"$TARGET_DB\" OWNER college_suggester;"

echo "== Loading the dump"
# Fed on standard input: the backups are readable by the deploy user only, so
# the postgres user couldn't open the file itself.
sudo -u postgres pg_restore --no-owner --role=college_suggester --dbname="$TARGET_DB" < "$DUMP"

echo "== Sanity check (row counts)"
sudo -u postgres psql -d "$TARGET_DB" -tAc \
  "SELECT 'leads', count(*) FROM leads UNION ALL SELECT 'universities', count(*) FROM universities UNION ALL SELECT 'partners', count(*) FROM partner_profiles;"

if [ -n "$UPLOADS_ARCHIVE" ]; then
  DEST="${UPLOADS_DEST:-/var/lib/college-suggester/uploads-restored}"
  echo "== Unpacking uploads into $DEST"
  mkdir -p "$DEST"
  tar -xzf "$UPLOADS_ARCHIVE" -C "$DEST" --strip-components=1
fi

echo "Restore into $TARGET_DB finished."
