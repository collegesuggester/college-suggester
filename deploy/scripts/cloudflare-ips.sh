#!/usr/bin/env bash
# Web traffic only through Cloudflare. Run as root once, then monthly by
# cloudflare-ips.timer (Cloudflare adds an address range now and then).
#
# - Nginx: trusts CF-Connecting-IP only from Cloudflare's addresses, so the
#   visitor's real address is what gets logged and rate-limited
#   (/etc/nginx/snippets/cloudflare-real-ip.conf).
# - Firewall: HTTP and HTTPS are let in from those addresses only, so nobody
#   can reach the site around Cloudflare (its protection, and a forged
#   CF-Connecting-IP header). SSH stays open.
#
# The list comes from https://www.cloudflare.com/ips/. If it can't be fetched
# or looks wrong, nothing is changed.
set -euo pipefail

SNIPPET=/etc/nginx/snippets/cloudflare-real-ip.conf
COMMENT=cloudflare

V4="$(curl -fsS --retry 3 https://www.cloudflare.com/ips-v4)"
V6="$(curl -fsS --retry 3 https://www.cloudflare.com/ips-v6)"
RANGES="$(printf '%s\n%s\n' "$V4" "$V6" | tr -d '\r' | sed '/^$/d')"

# Every line an address range, and about as many as Cloudflare has.
if [ "$(grep -cvE '^([0-9]{1,3}\.){3}[0-9]{1,3}/[0-9]{1,2}$|^[0-9a-f:]+/[0-9]{1,3}$' <<<"$RANGES")" != 0 ] \
  || [ "$(wc -l <<<"$RANGES")" -lt 15 ]; then
  echo "Cloudflare's address list looks wrong; nothing changed:" >&2
  echo "$RANGES" >&2
  exit 1
fi

echo "== Nginx: trust Cloudflare's addresses for the visitor's real address"
{
  echo "# Cloudflare's addresses, from https://www.cloudflare.com/ips/ ($(date -u +%F))."
  echo "# Written by deploy/scripts/cloudflare-ips.sh: edits here are overwritten."
  while read -r range; do echo "set_real_ip_from $range;"; done <<<"$RANGES"
  echo "real_ip_header CF-Connecting-IP;"
} > "$SNIPPET.new"
mv "$SNIPPET.new" "$SNIPPET"
if systemctl is-active --quiet nginx; then
  nginx -t
  systemctl reload nginx
fi

echo "== Firewall: HTTP and HTTPS from Cloudflare only"
while read -r range; do
  ufw allow proto tcp from "$range" to any port 80,443 comment "$COMMENT" >/dev/null
done <<<"$RANGES"
# Cloudflare is let in, so the open-to-everyone rule can go.
ufw --force delete allow 'Nginx Full' >/dev/null 2>&1 || true
# Ranges Cloudflare no longer lists (highest rule number first, as deleting
# renumbers the rest).
ufw status numbered \
  | sed -nE "s/^\[ *([0-9]+)\].* ([0-9a-f:.]+\/[0-9]+) +# $COMMENT\$/\1 \2/p" \
  | sort -rn \
  | while read -r number range; do
      grep -qxF "$range" <<<"$RANGES" || ufw --force delete "$number" >/dev/null
    done

echo "Cloudflare ranges: $(wc -l <<<"$RANGES"); firewall rules for them: $(ufw status | grep -c "# $COMMENT")"
