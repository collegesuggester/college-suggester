#!/usr/bin/env bash
# First-time setup of a fresh Ubuntu 24.04 LTS server (Hostinger KVM 1).
# Run once, as root, from the folder holding this file:  bash harden-server.sh
#
# Before running: export DEPLOY_PUBLIC_KEY with your SSH PUBLIC key, and keep
# this SSH session open until you have confirmed that you can log in as the
# deploy user in a second window. Root and password logins are turned off at
# the end: without a working key you would lock yourself out.
set -euo pipefail

DEPLOY_USER="${DEPLOY_USER:-deploy}"
DEPLOY_PUBLIC_KEY="${DEPLOY_PUBLIC_KEY:?Set DEPLOY_PUBLIC_KEY to your ssh-ed25519 public key}"
APP_DIR=/srv/college-suggester
DATA_DIR=/var/lib/college-suggester
ENV_DIR=/etc/college-suggester

echo "== Packages"
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get -y upgrade
DEBIAN_FRONTEND=noninteractive apt-get -y install \
  ufw fail2ban unattended-upgrades nginx certbot python3-certbot-nginx \
  postgresql postgresql-contrib rclone apache2-utils curl ca-certificates gnupg

echo "== Node.js (NODE_MAJOR must match .nvmrc)"
NODE_MAJOR="${NODE_MAJOR:-24}"
curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | bash -
apt-get -y install nodejs

echo "== Deploy user (no password, key only)"
id "$DEPLOY_USER" >/dev/null 2>&1 || adduser --disabled-password --gecos "" "$DEPLOY_USER"
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh"
grep -qF "$DEPLOY_PUBLIC_KEY" "/home/$DEPLOY_USER/.ssh/authorized_keys" 2>/dev/null \
  || echo "$DEPLOY_PUBLIC_KEY" >> "/home/$DEPLOY_USER/.ssh/authorized_keys"
chown "$DEPLOY_USER:$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh/authorized_keys"
chmod 600 "/home/$DEPLOY_USER/.ssh/authorized_keys"

# The deploy user may restart the site and nothing else as root.
cat > /etc/sudoers.d/college-suggester <<EOF
$DEPLOY_USER ALL=(root) NOPASSWD: /usr/bin/systemctl restart college-suggester, /usr/bin/systemctl restart college-suggester-staging
EOF
chmod 440 /etc/sudoers.d/college-suggester

echo "== Folders"
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$APP_DIR" "$APP_DIR/releases"
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" "${APP_DIR}-staging" "${APP_DIR}-staging/releases"
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$DATA_DIR" "$DATA_DIR/uploads" "$DATA_DIR/backups"
install -d -m 750 -o root -g "$DEPLOY_USER" "$ENV_DIR"

echo "== SSH: keys only, no root"
cat > /etc/ssh/sshd_config.d/99-hardening.conf <<EOF
PasswordAuthentication no
PermitRootLogin no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3
AllowUsers $DEPLOY_USER
EOF
sshd -t
systemctl reload ssh

echo "== Firewall: SSH, HTTP, HTTPS only"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo "== fail2ban: ban repeated failed SSH logins"
cat > /etc/fail2ban/jail.d/sshd.local <<EOF
[sshd]
enabled = true
maxretry = 4
findtime = 10m
bantime = 1h
EOF
systemctl enable --now fail2ban
systemctl restart fail2ban

echo "== Automatic security updates"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<EOF
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF

echo "== Swap file (4 GB RAM box: room for spikes)"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo 'vm.swappiness=10' > /etc/sysctl.d/99-swappiness.conf
  sysctl -p /etc/sysctl.d/99-swappiness.conf
fi

echo "== PostgreSQL: listen on localhost only, sized for 4 GB"
PG_CONF_DIR="$(dirname "$(sudo -u postgres psql -tAc 'SHOW config_file')")"
mkdir -p "$PG_CONF_DIR/conf.d"
cat > "$PG_CONF_DIR/conf.d/college-suggester.conf" <<EOF
listen_addresses = 'localhost'
shared_buffers = 768MB
effective_cache_size = 2GB
work_mem = 8MB
maintenance_work_mem = 128MB
max_connections = 60
EOF
systemctl restart postgresql

echo
echo "Done. Next (see deploy/README.md): create the database and user,"
echo "install the Nginx site and systemd unit, get a TLS certificate, and"
echo "copy production.env into $ENV_DIR."
