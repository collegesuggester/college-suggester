# Deployment: Hostinger KVM 1 (Ubuntu 24.04)

Everything needed to run the site on one server, with the steps in order.
`harden-server.sh` has been run on the client's KVM 1 (December 2026); the
steps after it are being run for the first time there now. Rehearse changes on
the staging site first.

```
Visitor → Cloudflare (DNS, CDN, WAF, Turnstile) → Nginx (TLS) → Next.js (127.0.0.1:3000)
                                                              ↘ PostgreSQL (localhost)
Uploads: /var/lib/college-suggester/uploads      Backups: nightly → Cloudflare R2
```

| File                                       | What it is                                                                                              |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `scripts/harden-server.sh`                 | One-time server setup: deploy user, SSH keys only, firewall, fail2ban, updates, swap, PostgreSQL tuning |
| `nginx/college-suggester.conf`             | The site: HTTPS, www → apex, caching, security headers, form rate limit                                 |
| `nginx/college-suggester-staging.conf`     | Staging on a subdomain: password + never indexed                                                        |
| `nginx/college-suggester-proxy.conf`       | Shared proxy settings (copied to `/etc/nginx/snippets/`)                                                |
| `systemd/college-suggester.service`        | Runs the site; restarts it if it stops                                                                  |
| `systemd/college-suggester-backup.*`       | Nightly backup timer                                                                                    |
| `systemd/college-suggester-digest.*`       | Morning reminder emails (8:00 IST)                                                                      |
| `scripts/release.sh`                       | On the server: migrate, switch release, health check, roll back on failure                              |
| `scripts/rollback.sh`                      | Put the previous release back                                                                           |
| `scripts/backup.sh` / `scripts/restore.sh` | Nightly backup; restore (into a scratch database by default)                                            |
| `env.production.example`                   | The server's settings file (never committed with real values)                                           |
| `../.github/workflows/deploy.yml`          | Builds in GitHub, ships over SSH: `main` → production after CI passes; staging by manual button         |

## 1. Before you start (the client provides)

Guides to forward to the client for each of these: [docs/06-client-setup-guides.md](../docs/06-client-setup-guides.md).

- The KVM 1 (Ubuntu 24.04 LTS) and its IP address.
- The domain, with DNS on Cloudflare, and a Cloudflare account for R2 (backups).
- Turnstile keys, a Resend account for email (or another provider: one file, `src/lib/notifications/email.ts`).
- Real contact numbers and the legal texts (they go in the admin panel, not here).

## 2. Set the server up (once)

1. On your own computer make two SSH keys (the `.pub` files are public; the others stay secret):
   - yours, for looking after the server: `ssh-keygen -t ed25519 -C "college-suggester-deploy" -f ~/.ssh/college_suggester_deploy`.
     Add its `.pub` line in hPanel (**VPS → Settings → SSH keys**): that is root's key.
   - GitHub's, for deploying only (no passphrase, it runs unattended):
     `ssh-keygen -t ed25519 -N "" -C "college-suggester-ci" -f ~/.ssh/college_suggester_ci`.
2. Log in to the server as root with your key, copy `deploy/scripts/harden-server.sh` there, and run:
   `DEPLOY_PUBLIC_KEY="<GitHub's .pub line>" bash harden-server.sh`
3. **In a second window**, check both logins **before** closing the first window: `ssh -i ~/.ssh/college_suggester_deploy root@SERVER`
   and `ssh -i ~/.ssh/college_suggester_ci deploy@SERVER`. Password logins are now off; root takes a key only.
4. Create the database (as the `postgres` user):
   ```
   sudo -u postgres psql -c "CREATE ROLE college_suggester LOGIN PASSWORD 'LONG_RANDOM_PASSWORD';"
   sudo -u postgres psql -c "CREATE DATABASE college_suggester OWNER college_suggester;"
   ```
   Use letters and digits in the password (it goes into a URL).
5. Put the settings in place: copy `env.production.example` to `/etc/college-suggester/production.env`, fill it in, then
   `chown root:deploy /etc/college-suggester/production.env && chmod 640 /etc/college-suggester/production.env`.
6. The service: `cp deploy/systemd/college-suggester.service /etc/systemd/system/ && systemctl daemon-reload && systemctl enable college-suggester`
   (it starts with the first release).
7. Cloudflare first: the domain's DNS on Cloudflare, `A @ → SERVER` and `CNAME www → DOMAIN`, both **proxied** (orange cloud).
8. Web traffic only through Cloudflare, and Nginx told which addresses are Cloudflare's (refreshed monthly):
   ```
   install -m 755 deploy/scripts/cloudflare-ips.sh /usr/local/sbin/
   cp deploy/systemd/cloudflare-ips.* /etc/systemd/system/
   bash /usr/local/sbin/cloudflare-ips.sh && systemctl daemon-reload && systemctl enable --now cloudflare-ips.timer
   ```
9. Nginx and the certificate. The certificate comes first (the full site file names it), from an HTTP-only site that
   answers certbot's challenge under `/var/www/certbot`; the full file keeps that path on ports 80 and 443, so renewals
   work with Cloudflare's "Always Use HTTPS" on:
   ```
   cp deploy/nginx/college-suggester-proxy.conf /etc/nginx/snippets/
   rm /etc/nginx/sites-enabled/default        # the full file has its own catch-all
   # a temporary port-80 server for DOMAIN and www.DOMAIN with
   #   location /.well-known/acme-challenge/ { root /var/www/certbot; }
   certbot certonly --webroot -w /var/www/certbot -d DOMAIN -d www.DOMAIN \
     --register-unsafely-without-email --agree-tos --deploy-hook "systemctl reload nginx"
   sed 's/EXAMPLE\.IN/DOMAIN/g' deploy/nginx/college-suggester.conf > /etc/nginx/sites-available/college-suggester
   ln -sfn /etc/nginx/sites-available/college-suggester /etc/nginx/sites-enabled/
   nginx -t && systemctl reload nginx && certbot renew --dry-run
   ```
   Before launch, keep search engines out (removed at launch, §9):
   `echo 'add_header X-Robots-Tag "noindex, nofollow" always;' > /etc/nginx/snippets/college-suggester-prelaunch.conf`
10. In Cloudflare: **SSL/TLS → Full (strict)** (a new site starts on an automatic mode that may talk plain HTTP to the
    server, and then the port-80 redirect would loop), **Always Use HTTPS** and **Automatic HTTPS Rewrites** on, minimum
    TLS 1.2. Bot Fight Mode: only once certificate renewals and any payment webhooks are known to pass it (on the free
    plan it can't be skipped for a path).

## 3. Staging (client testing)

Repeat steps 6 and 9 with the `-staging` files (port 3001, its own database `college_suggester_staging`, its own
`/etc/college-suggester/staging.env` with `NEXT_PUBLIC_SITE_URL=https://staging.DOMAIN`; its Nginx file sends
X-Robots-Tag itself, which is what keeps it out of search engines: `SITE_NOINDEX=1` in an env file doesn't reach
robots.txt, which is built in CI), and
`htpasswd -c /etc/nginx/.htpasswd-staging client`. Copy the systemd unit to `college-suggester-staging.service` and change
its port, folder and env file. The client tests here before anything goes to production.

## 4. GitHub (once)

Create two **environments** (Settings → Environments): `staging` and `production` (add yourself as a required reviewer on
`production`, so nothing goes live without a second look). In each, set:

| Kind     | Name                 | Value                                                         |
| -------- | -------------------- | ------------------------------------------------------------- |
| Variable | `SITE_URL`           | `https://DOMAIN` (staging: `https://staging.DOMAIN`)          |
| Variable | `TURNSTILE_SITE_KEY` | the public Turnstile key                                      |
| Secret   | `DEPLOY_HOST`        | the server's IP address or name                               |
| Secret   | `DEPLOY_USER`        | `deploy`                                                      |
| Secret   | `DEPLOY_SSH_KEY`     | GitHub's **private** key from step 1 (`college_suggester_ci`) |
| Secret   | `DEPLOY_KNOWN_HOSTS` | output of `ssh-keyscan -t ed25519 SERVER`                     |

Then switch the target on: **Settings → Secrets and variables → Actions → Variables** (repository variables, not the
environment's): `DEPLOY_STAGING` = `true`, and later `DEPLOY_PRODUCTION` = `true`. Until a target is switched on, a
push to its branch runs the Deploy workflow but skips the build and deploy (a notice says so), instead of failing. The
build never connects to a database; the real `DATABASE_URL` lives only in the server's env file.

## 5. Prepare the database (once), then the first deploy

The first release is checked by opening the site, and the site needs its starting data. So the database is prepared
first, from your own computer (a checkout of this repository) through a tunnel, which also means the server needs no
build tools.

On Windows, open the tunnel with Windows' own `ssh` (PowerShell, `C:\Windows\System32\OpenSSH\ssh.exe`), not Git
Bash's: Git Bash's dropped the connection in the middle of a migration every time (`P1017 Server has closed the
connection`). If that happens, check that nothing of the cut-off migration is in the database (PostgreSQL undid it
when the connection dropped: its tables are not there), then mark it with
`npx prisma migrate resolve --rolled-back <name>` and run `npm run db:deploy` again.

```
# window 1: open the tunnel and leave it running
ssh -i ~/.ssh/college_suggester_deploy -N -L 5433:localhost:5432 root@SERVER

# window 2, in the project folder (DATABASE_URL points at the tunnel)
export DATABASE_URL="postgresql://college_suggester:PASSWORD@localhost:5433/college_suggester?schema=public"
npm run db:deploy                        # creates every table
NODE_ENV=production npm run db:seed      # languages, states, courses, exams, plans, menus, settings (no starter universities)
npm run admin:create -- --email owner@DOMAIN --name "Owner" --role super_admin   # the first account; prints the password once
```

Then push to `main` (production, once CI passes) or run the **Deploy** workflow by hand (staging or production). The server migrates
the database (nothing to do the first time), switches to the new release, restarts the site and checks `/en` answers.
If it does not answer it puts the previous release back by itself and the job fails.

Check the site in a browser, sign in to `/admin`, fill Settings, then load the client's universities
(University Data Template import).

## 6. Every day after

- **Deploy**: merge to `main`. **Roll back**: `bash /srv/college-suggester/current/deploy/scripts/rollback.sh production`.
  Database changes are written to be additive, so the previous release still runs on the newer database.
- **Logs**: `journalctl -u college-suggester -f`.
- **Updates**: Ubuntu security updates install themselves. Look at the server monthly (`apt list --upgradable`).
- **Disk and memory**: `df -h`, `free -h`. The swap file and `MemoryMax` in the service keep one busy hour from taking the site down.
- **Uptime**: add the domain to a free monitor (UptimeRobot or Better Stack) that emails the client.

## 7. Backups (set up before launch)

Every night at 2:30 India time: the database (checked readable) and the uploads, kept on the server for 14 days in
`/var/lib/college-suggester/backups` (deploy user only). That covers mistakes, not losing the server: add the off-server
copy (steps 3–5) as soon as there is somewhere to put it.

1. Enable the timer:
   ```
   cp deploy/systemd/college-suggester-backup.* /etc/systemd/system/
   systemctl daemon-reload && systemctl enable --now college-suggester-backup.timer
   ```
2. Run it once by hand (`systemctl start college-suggester-backup`, then `journalctl -u college-suggester-backup`)
   and rehearse a restore (§8).
3. Off the server, Cloudflare R2 (free up to 10 GB, but Cloudflare wants a card on file first): create a bucket
   `college-suggester-backups` and an API token limited to it.
4. As the deploy user: `rclone config` → new remote called `r2` (type S3, provider Cloudflare).
5. Create `/etc/college-suggester/backup.env` (`root:deploy`, mode 640) with `RCLONE_REMOTE=r2:college-suggester-backups`
   (other settings: the comments at the top of `scripts/backup.sh`); run step 2 again and check the files appear in R2.
6. Keep Hostinger's weekly backups on (hPanel → VPS → Backups & Monitoring) as a separate safety net.

## 7a. Morning reminders

Each morning at 8:00 India time, every partner gets their calls for the day and the admin team a
summary of yesterday (`src/lib/reminders/digest.ts`). They go out once a day, however often the
timer fires.

1. In `/etc/college-suggester/production.env`, set `CRON_SECRET` to 32+ random characters
   (`openssl rand -hex 32`), and restart the app.
2. Enable the timer:
   ```
   cp deploy/systemd/college-suggester-digest.* /etc/systemd/system/
   systemctl daemon-reload && systemctl enable --now college-suggester-digest.timer
   ```
3. Check it: `systemctl list-timers | grep digest`. After 8:00, `journalctl -u college-suggester-digest`
   shows `{"status":"sent",…}` (or `"skipped"` on a second run the same day).

## 8. Restore runbook (rehearse once before launch)

A backup you have never restored is a hope, not a backup. Do this on a quiet day and write down how long it took.

**Rehearsal (touches nothing live):**

1. Download the newest `db-….dump` and `uploads-….tar.gz` from R2 (`rclone copy r2:college-suggester-backups/database/ .`).
2. `bash deploy/scripts/restore.sh db-….dump uploads-….tar.gz` restores into `college_suggester_restore` and
   `/var/lib/college-suggester/uploads-restored`, and prints row counts for leads, universities and partners.
3. Compare the counts with the live site. Open a few restored images. Drop the scratch database when done.

**A real disaster (data lost or corrupted):**

1. Stop the site: `sudo systemctl stop college-suggester` (visitors see Cloudflare's error page, not broken data).
2. `TARGET_DB=college_suggester bash deploy/scripts/restore.sh <dump> <uploads>` and type `RESTORE` when asked.
3. Copy the restored uploads over `/var/lib/college-suggester/uploads`.
4. Start the site, sign in, check the newest lead and a university page.
5. Leads received after the last backup (up to a day) are lost: tell the client the time of the backup used.

## 9. Before launch: checklist

- [ ] Staging tested and signed off by the client
- [ ] Legal pages (Terms, Privacy, Refund, Contact) written and published; footer links visible
- [ ] Contact numbers, WhatsApp and email set in Settings; test the Call and WhatsApp buttons on a phone
- [ ] Tracking IDs set; events seen in GA4 DebugView (`lead_submit`, `call_click`, `whatsapp_click`)
- [ ] `robots.txt` and `sitemap.xml` open on the real domain; Search Console verified and the sitemap submitted
- [ ] A test lead reaches the admin inbox and the alert email arrives
- [ ] Turnstile keys set; a bot-like burst of enquiries is refused
- [ ] Backup ran and a restore was rehearsed
- [ ] Search engines let in: `rm /etc/nginx/snippets/college-suggester-prelaunch.conf && nginx -t && systemctl reload nginx`,
      then no `x-robots-tag` header on the homepage (`curl -sI https://DOMAIN/`)
- [ ] Lighthouse mobile ≥ 90 on the homepage, a university page and the college list
