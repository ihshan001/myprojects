# DEVI BANGLES — Complete VPS + CyberPanel Deployment Guide

End-to-end walkthrough: buy/configure a VPS, install CyberPanel, point your
domain, upload the system, create the database, set up email, DNS records,
SSL, and go live. Every step below is a command or a click-path.

> **Time estimate:** ~45–60 minutes (mostly waiting for installs/DNS).
> **Assumes:** a domain you control (e.g. `yourstore.com`) and a VPS with a
> public IP. The store is PHP + MySQL and the CMS lives at `/cms/`.

---

## 0. What you need

| Item | Example |
|---|---|
| VPS with **at least 2 GB RAM** (recommended: 2–4 GB, 2 vCPU) | DigitalOcean / Vultr / Linode / Hostinger / AWS Lightsail |
| OS: **Ubuntu 22.04 LTS or 24.04 LTS** (CyberPanel officially supports these) | Ubuntu 24.04 |
| A domain with DNS access | `yourstore.com` |
| SSH client (Terminal / PuTTY / VS Code) | — |

---

## 1. Create the VPS

1. Sign up at your provider and **Create a droplet/server**.
2. Choose **Ubuntu 22.04 LTS** (or 24.04), **2 GB RAM / 2 vCPU** minimum.
3. Add your SSH key (recommended) **or** set a root password (you'll need it to SSH).
4. Note the server's **public IP** — you'll use it a lot (call it `YOUR_IP`).

> Optional but recommended: set the hostname early
> `sudo hostnamectl set-hostname yourstore.com`

---

## 2. SSH into the server

```bash
ssh root@YOUR_IP
```
(Windows: open PowerShell/PuTTY, connect to `YOUR_IP` as `root`.)

---

## 3. Install CyberPanel

Update the system first:

```bash
apt update && apt upgrade -y
```

Then run the official CyberPanel installer (choose **Full** installation — it
installs LiteSpeed/OpenLiteSpeed, PHP, MariaDB, and phpMyAdmin):

```bash
sh <(curl https://raw.githubusercontent.com/usmannasir/cyberpanel/stable/preSubmit.sh || wget -O - https://raw.githubusercontent.com/usmannasir/cyberpanel/stable/preSubmit.sh)
```

During install:
- Choose **1 (Full)** for the installation type.
- Choose **1 (OpenLiteSpeed)** or **2 (LiteSpeed Enterprise)** — either works.
- It will ask you to set the **CyberPanel admin password** and an email.
- Wait for it to finish (5–15 min). At the end it prints the panel URL, e.g.
  `https://YOUR_IP:8090`.

> The CyberPanel admin panel runs on **port 8090 (HTTPS)** with a self-signed
> cert — your browser will warn once; click through.

---

## 4. First login + quick panel tour

1. Open `https://YOUR_IP:8090` in your browser.
2. Log in with `admin` and the password you set.
3. Explore the left menu — you'll use: **Websites**, **Databases**,
   **Email**, **SSL**, **DNS**, **PHP**.

---

## 5. Point your domain to the VPS (DNS)

You need TWO DNS steps. Do whichever your registrar supports:

### Option A — A records at your registrar (simplest, recommended)
At your domain registrar (GoDaddy, Namecheap, Cloudflare, etc.) create:

| Type | Name/Host | Value | TTL |
|---|---|---|---|
| A | `@` (root) | `YOUR_IP` | 3600 |
| A | `www` | `YOUR_IP` | 3600 |

If you plan to run email on this server you'll add MX/SPF/etc. later
(see section 10).

### Option B — Use CyberPanel as the DNS server
1. In CyberPanel: **DNS → Create Nameserver** → follow the on-screen text
   (set `ns1.yourstore.com` and `ns2.yourstore.com`).
2. At your registrar, set the domain's **nameservers** to
   `ns1.yourstore.com` / `ns2.yourstore.com` and add A records for those
   names pointing to `YOUR_IP`.
3. In CyberPanel: **DNS → Create DNS Zone** → add the domain → it creates
   A/AAAA/www records automatically.

> DNS changes can take 15 minutes to a few hours to propagate. You can check
> with `dig yourstore.com +short` from your PC, or sites like dnschecker.org.

---

## 6. Create the website in CyberPanel

1. **Websites → Create Website**.
2. Pick a **package** (create one if none exist: *Packages → Create Package*,
   e.g. limit 1 domain, 1 GB disk).
3. Domain name: `yourstore.com`
4. **PHP Version:** choose 8.x (8.1–8.4 — whatever the panel lists; 8.2+ ideal).
5. Check **Create website** → Submit.

This creates:
- A website user (e.g. `yourstore`) and home dir: `/home/yourstore/`
- The web root: `/home/yourstore/public_html/`
- A database user `yourstore_*` placeholder (you'll create the real DB next)

---

## 7. Upload the Devi Bangles system

The project root contains `index.html`, `cms/`, `api/`, `includes/`, `js/`,
`css/`, `images/`, `sql/`, `cache/`, `logs/`, `check.php`. Upload the
**CONTENTS** (not the `devibangles` folder itself) into `public_html`.

### Option 1 — CyberPanel File Manager (easiest)
1. **Websites → List Websites → Manage → File Manager**
2. Navigate to `public_html`, click **Upload**, and drop your files
   (upload the zip, then *right-click → Extract* if you prefer).

### Option 2 — SFTP (recommended for many files)
The website user has an SFTP account:

```bash
# from your local PC, using the website username/password you set at creation
sftp yourstore@YOUR_IP
cd public_html
put -r devibangles/* .     # uploads the contents
```

### Option 3 — SCP (from your local machine)
```bash
scp -r devibangles/* root@YOUR_IP:/home/yourstore/public_html/
chown -R yourstore:yourstore /home/yourstore/public_html
```

After upload, verify:
```bash
ls /home/yourstore/public_html/     # should show index.html, cms/, api/, ...
```

---

## 8. Create the database + import seed.sql (phpMyAdmin)

1. **Databases → Create Database**
   - Database name: e.g. `yourstore_db`
   - Username + strong password (note them — you'll put them in `includes/db.php`).
2. Open **Databases → Manage → phpMyAdmin** (button).
3. Select the `yourstore_db` database on the left.
4. **Import** tab → choose `sql/seed.sql` from your upload → **Go**.
   - This creates ALL 7 tables AND the seed data (16 products, 10 categories,
     2 users, 3 pages, settings).
   - `sql/schema.sql` is the structure-only version if you prefer.
5. Confirm: left sidebar now shows `settings, categories, products, users,
   rate_limit_buckets, order_intents, pages`.

### Configure the site's DB credentials
Edit `includes/db.php` on the server (via File Manager or SSH):

```php
define('DB_HOST', 'localhost');
define('DB_NAME', 'yourstore_db');
define('DB_USER', 'yourstore_user');
define('DB_PASS', 'your-strong-password');
```

---

## 9. Permissions + PHP settings (critical)

### Writable folders (uploads, cache, logs)
The web server must be able to WRITE to `images/`, `cache/`, `logs/`:

```bash
cd /home/yourstore/public_html
chown -R yourstore:yourstore images cache logs
chmod -R 775 images cache logs
```

Without this: photo uploads fail with "WebP conversion failed" and the file
cache won't persist.

### PHP upload limits + WebP (GD)
1. **Websites → List Websites → Manage → PHP Settings** → set
   `upload_max_filesize` and `post_max_size` to **10M** (default 2M is too
   small for product photos).
2. **GD WebP:** OpenLiteSpeed ships PHP with GD. If `check.php` reports
   "GD WebP support: FAIL", go to **PHP → Rebuild PHP** (pick your version,
   enable the GD/WebP options) or install via the panel's package manager.

---

## 10. Email setup (mailboxes + DNS)

### 10a. Create mailboxes
1. **Websites → List Websites → Manage → Email → Create Email Account**
   (or **Email → Create Email Account** → choose domain).
2. Create e.g. `info@yourstore.com` and `orders@yourstore.com` with strong
   passwords.
3. Webmail: CyberPanel includes **Roundcube** — users log in at
   `https://YOUR_IP:8090/roundcube/` or the domain-based webmail URL shown in
   the panel.
4. In the panel's Email section, note the **DKIM** value it displays — you'll
   paste it into DNS below.

### 10b. Add the email DNS records
At your registrar (or in CyberPanel DNS if you used Option B in §5), add:

| Type | Name | Value |
|---|---|---|
| MX | `@` | `yourstore.com` (priority 0) |
| TXT | `@` | `v=spf1 ip4:YOUR_IP -all` (or `v=spf1 a mx ip4:YOUR_IP -all`) |
| TXT | `default._domainkey` | `v=DKIM1; k=rsa; p=<the DKIM key shown in CyberPanel>` |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:admin@yourstore.com; pct=100` |

These (SPF, DKIM, DMARC) stop your emails going to spam. Check with
`dig yourstore.com TXT` after propagation.

---

## 11. SSL (Let's Encrypt) — store + CMS

1. **Websites → List Websites → Manage → SSL**.
2. Choose **Issue SSL** (Let's Encrypt).
3. Tick both `yourstore.com` and `www.yourstore.com`.
4. Email for notifications → **Issue SSL**.
5. Wait for the green "SSL installed" message (the panel auto-renews).

After this: `https://yourstore.com/` (store) and `https://yourstore.com/cms/`
(CMS) work over HTTPS. The CMS session cookies automatically use
`SameSite=None; Secure` + Partitioned over HTTPS, so login works everywhere,
even in preview iframes.

> If you use Cloudflare in front, set your Cloudflare SSL mode to **Full
> (strict)** and keep the CyberPanel cert.

---

## 12. Verify everything

1. Open `https://yourstore.com/check.php` → **"All checks passed"** (17 checks:
   PHP version, extensions, GD WebP, DB connection + seed, writable folders,
   key files).
2. Open `https://yourstore.com/` → store renders with products, images, hero.
3. Open `https://yourstore.com/cms/` → CMS loads.
4. Send a test email from Roundcube → confirm it arrives (not spam).

---

## 13. Go-live checklist

- [ ] **Delete `check.php`** from the server (don't ship diagnostics).
- [ ] **Login is already enabled.** Change the default CMS passwords:
- [ ] **Change the CMS passwords**: log in as `admin`/`admin123` → Users →
      change admin password; also change `client`/`client123`. (Or edit the
      users in phpMyAdmin / re-run with your own hashes.)
- [ ] **Update the WhatsApp number + contact info** in CMS → Content & Pages →
      Contact tab (default is the placeholder `94770000000`).
- [ ] Confirm `DB_HOST`/credentials in `includes/db.php` match §8.
- [ ] Backups: set CyberPanel **Backups** schedule (or provider snapshots) for
      `public_html` + the database.

---

## 14. Day-to-day admin

| Task | Where |
|---|---|
| Restart web server | Websites → List Websites → Manage → restart (or `systemctl restart lsws`) |
| PHP errors | Websites → Manage → Logs |
| Database backup | Databases → Manage → phpMyAdmin → Export |
| New mailbox | Email → Create Email Account |
| Renew/issue SSL | Websites → Manage → SSL |
| Edit files | Websites → Manage → File Manager |

---

## 15. Troubleshooting quick table

| Symptom | Likely cause / fix |
|---|---|
| `check.php` shows "Writable: FAIL" | `chmod 775` + chown `images cache logs` (see §9) |
| Upload says "WebP conversion failed" | GD without WebP, or folder not writable (§9) |
| `check.php` DB check fails | Credentials in `includes/db.php` wrong, or `seed.sql` not imported (§8) |
| CMS won't log in | Wrong credentials (defaults admin/admin123, client/client123), the IP/email whitelist is blocking you, or cookies blocked — open `/cms/` in a normal tab |
| Emails go to spam | SPF/DKIM/DMARC records missing or wrong (§10b) |
| SSL fails to issue | Domain DNS not pointing at this server yet (§5) |
| Store loads but no images | `images/` uploads not writable, or DB image paths wrong (CMS → Image Library shows them) |
| Ports 8081/8082 in this guide? | Those are only for the local/preview setup — on CyberPanel you use standard 80/443 with `/cms/`. |

---

That's it — the store is live. The same `sql/seed.sql`, `check.php` and this
guide also work for a local PC setup (XAMPP/Laragon + phpMyAdmin): install,
copy to `htdocs`, import the seed in phpMyAdmin, adjust `includes/db.php`,
open `check.php`. See the main README for the local quick start.
