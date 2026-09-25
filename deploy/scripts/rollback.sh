#!/usr/bin/env bash
# Puts the previous release back:  bash rollback.sh <production|staging>
# Database migrations are not undone: releases are written so that the
# previous version still runs on the newer schema (additive migrations).
set -euo pipefail

TARGET="${1:?production or staging}"
case "$TARGET" in
  production) APP_DIR=/srv/college-suggester;         SERVICE=college-suggester ;;
  staging)    APP_DIR=/srv/college-suggester-staging; SERVICE=college-suggester-staging ;;
  *) echo "Unknown target" >&2; exit 1 ;;
esac

CURRENT="$(readlink -f "$APP_DIR/current")"
PREVIOUS="$(ls -1dt "$APP_DIR"/releases/* | grep -vxF "$CURRENT" | head -n 1)"
[ -n "$PREVIOUS" ] || { echo "No earlier release to go back to." >&2; exit 1; }

ln -sfn "$PREVIOUS" "$APP_DIR/current.new"
mv -Tf "$APP_DIR/current.new" "$APP_DIR/current"
sudo /usr/bin/systemctl restart "$SERVICE"
echo "Now running $(basename "$PREVIOUS") (was $(basename "$CURRENT"))."
