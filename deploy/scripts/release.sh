#!/usr/bin/env bash
# Runs on the server, as the deploy user, from the GitHub Actions deploy job.
# Usage: release.sh <artifact.tar.gz> <production|staging>
#
# The artifact is built in CI (this 1 vCPU box never runs a build). Each
# release gets its own folder; "current" is a symlink switched only after the
# database migration succeeds, so a failed migration leaves the running site
# untouched. The newest five releases are kept for a quick rollback.
set -euo pipefail

ARTIFACT="${1:?artifact path}"
TARGET="${2:?production or staging}"

case "$TARGET" in
  production) APP_DIR=/srv/college-suggester;         SERVICE=college-suggester;         ENV_FILE=/etc/college-suggester/production.env; PORT=3000 ;;
  staging)    APP_DIR=/srv/college-suggester-staging; SERVICE=college-suggester-staging; ENV_FILE=/etc/college-suggester/staging.env;    PORT=3001 ;;
  *) echo "Unknown target: $TARGET" >&2; exit 1 ;;
esac

RELEASE="$APP_DIR/releases/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$RELEASE"
tar -xzf "$ARTIFACT" -C "$RELEASE"

echo "== Migrating the database (with the new release's own files)"
set -a; . "$ENV_FILE"; set +a
( cd "$RELEASE" && node node_modules/prisma/build/index.js migrate deploy )

echo "== Switching to the new release"
PREVIOUS="$(readlink -f "$APP_DIR/current" 2>/dev/null || true)"
ln -sfn "$RELEASE" "$APP_DIR/current.new"
mv -Tf "$APP_DIR/current.new" "$APP_DIR/current"
sudo /usr/bin/systemctl restart "$SERVICE"

echo "== Checking it came up"
# The homepage as Nginx asks for it (https, by the visitor's address), and it
# must answer 200 itself: a redirect is not a page. (/en only redirects to /,
# so a release that broke every English page once passed as "healthy".)
healthy() {
  [ "$(curl -s -o /dev/null -w '%{http_code}' -H 'X-Forwarded-Proto: https' \
        "http://127.0.0.1:$PORT/")" = 200 ]
}
for i in $(seq 1 20); do
  if healthy; then
    echo "Healthy."
    # Keep the newest five releases.
    ls -1dt "$APP_DIR"/releases/* | tail -n +6 | xargs -r rm -rf
    rm -f "$ARTIFACT"
    exit 0
  fi
  sleep 2
done

echo "The new release did not answer. Rolling back." >&2
if [ -n "$PREVIOUS" ] && [ -d "$PREVIOUS" ]; then
  ln -sfn "$PREVIOUS" "$APP_DIR/current.new"
  mv -Tf "$APP_DIR/current.new" "$APP_DIR/current"
  sudo /usr/bin/systemctl restart "$SERVICE"
fi
exit 1
