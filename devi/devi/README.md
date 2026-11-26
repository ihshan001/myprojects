# DEVI BANGLES — Jewellery Store + CMS

A complete WhatsApp-based e-commerce website for a South Indian jewellery store,
rebuilt on **HTML + CSS + vanilla JS + PHP + MySQL** with a full **CMS portal**
in a separate folder (`/cms`).

The storefront looks **exactly** like the original static site — same design,
same layouts, same colors, same fonts. The only difference is that **every
value now comes from the MySQL database** instead of a hardcoded `config.js`.
The frontend contains **zero mockup product data** anymore; everything is
edited through the CMS and stored in the database (`sql/seed.sql`).

---

## 1. What was built

| Feature | Where |
|---|---|
| Storefront (home, catalog, product, contact, care guide, shipping) | `/` and `/pages` |
| CMS portal (separate folder) | `/cms` |
| Database schema + full seed data | `/sql/seed.sql` |
| Public site API (cached) | `/api/site.php` |
| WhatsApp order token (anti-abuse) | `/api/order-token.php` |
| Shared PHP core (DB, rate limiter, cache, auth, upload) | `/includes` |

### 1.1 CMS — two roles
- **admin** (`admin` / `admin123`): full authority — CRUD products, categories,
  content, static pages, users, rate-limit settings, cache, order log, blocked IPs.
- **client** (`client` / `client123`): **edit-access** role —
  - **Products:** edit every field of existing products (name, price, badge,
    description, image, featured, active toggle) — but cannot **create new** or
    **delete** products.
  - **Content & Pages:** edit the existing **Contact**, **Hero**,
    **Trust Markers**, **Heritage**, **Custom CTA** and **Pages** (Care Guide /
    Shipping / Contact). They can change values but cannot **add or remove**
    rows (trust markers, stats) or create new pages — that stays admin-only.
  - **Image Library:** browse + copy paths (upload is admin-only).
  - Everything else (categories, shop, footer, nav links, users, orders,
    settings, uploads, cache) returns `403`.
  - **Not rate-limited** — logged-in admins and clients work without hitting
    the token buckets (the public storefront and the login page keep theirs).

### 1.1b Configuration via `.env`
Copy `.env.example` to `.env` to configure: database (`DB_HOST/NAME/USER/PASS`),
`AUTH_ENABLED` (keep `true` in production), `DEVI_CHECK_ENABLED` (keep `false`
on public deployments), `ALLOWED_CMS_IPS` and `ALLOWED_CMS_EMAILS` (CMS access
whitelist), `TRUSTED_PROXY_IPS`, and `STORE_URL`. Run `php check.php` over SSH
for safer diagnostics; only temporarily enable the web checker on a restricted
origin if CLI access is unavailable.
Forwarded client-IP headers are ignored unless `REMOTE_ADDR` matches a trusted
proxy IP/CIDR in `TRUSTED_PROXY_IPS`; leave it blank when the PHP server is
directly exposed. If using a CDN/reverse proxy, keep the origin locked to that
proxy and maintain its current IP ranges. The CMS IP/email whitelist can also
be edited from CMS → Settings → **CMS access whitelist** (empty = allow
everyone). If you restrict CMS IPs, include your own IP or you'll be locked out
(the UI warns; reset via `.env`/phpMyAdmin).

### 1.2 Everything is editable in the CMS
- Products (name, price, badge, description, image, featured, active, sort)
- Categories (name, description, image, featured/wide/homepage flags)
- Shop identity, contact info & WhatsApp number, hero banner, trust markers,
  heritage section, custom-order CTA, footer, nav links
- Static pages (Care Guide, Shipping & Returns, Contact)
- Rate limiting, cache TTL, blocked IPs, maintenance mode

### 1.3 Photo upload → automatic WebP
Upload a product/category photo in the CMS: it is validated, resized to a max
of 1200 px, **converted to WebP (quality 82)** and the original is discarded.
PHP GD extension required.

### 1.4 Token-bucket rate limiting (exactly as requested)
- Every request consumes **1 token**.
- General API bucket: **100** tokens · strict/checkout bucket: **50**.
- The bucket **never resets instantly** at minute boundaries. It refills
  gradually — **1 token every 1.67 seconds** (≈36 tokens/min), so after
  draining 100 tokens it takes ~167 s to refill completely.
- Rejections return `HTTP 429` with a `Retry-After` header.
- Configurable in **CMS → Settings** (capacity and seconds-per-token per scope).
- Buckets persist in the `rate_limit_buckets` table (survive restarts).

### 1.5 WhatsApp checkout — prankster protection
The store sells via WhatsApp: "Checkout on WhatsApp" opens `wa.me` with a
pre-filled order. To stop pranksters script-spamming hundreds of wa.me links:

1. The browser must first obtain a **server-issued order token** from
   `/api/order-token.php`.
2. The server **rate-limits per IP and per device cookie** (order bucket),
3. enforces a **60 s minimum interval** between orders per device,
4. caps **orders per IP per hour** (default 5),
5. rejects **honeypot** fields (bots fill hidden fields, humans don't),
6. validates name/address,
7. **recomputes the total server-side from database prices** (prices can't be
   tampered with),
8. **logs every order intent** (IP, user-agent, name, items, total) so the
   owner can spot abuse, and
9. lets the admin **block any IP** from the CMS (blocked visitors are rejected
   site-wide with 403).

### 1.6 Caching (100s of visitors)
- The public config API is assembled from the DB once and cached to a flat
  file (default **60 s TTL**, editable). On a cache hit the request touches
  **zero** database rows.
- Any CMS save **purges the cache** → storefront updates instantly.
- `.htaccess` adds gzip compression, 1-year browser caching for images/CSS/JS,
  and security headers (Apache).


### 1.8 Demo mode / static hosting (no PHP needed)
The site has a **hardcoded fallback** — all products, categories and content are
also baked into `js/config.js` as `FALLBACK_CONFIG` (generated from the seed
data). When the API/database is **not** reachable — e.g. you double-click
`index.html` straight from disk (`file://`), or you upload the files to a
static host like **GitHub Pages** where PHP can't run — the site **still works
fully** and shows a small status dot next to the cart icon — **green
(blinking) = database connected** (live data), **red = not connected** (built-in
demo data); hover it for the text. The fallback data itself is sample data.

- **With backend** (Apache/PHP + MySQL): `api/site.php` is reachable → live
  database content is used, no notice.
- **Without backend** (file://, GitHub Pages): automatically falls back to the
  built-in sample data.
- Regenerate the fallback from the DB: `php tools/gen-fallback.php <shop-dir>`
  then `php tools/build-config.php <shop-dir>` (keeps them in sync with the seed).
- `sql/`, `check.php`, `api/`, `includes/`, `cms/` are server-side; they are
  simply ignored on a static host — the storefront still demos perfectly.
  (`.nojekyll` is included for GitHub Pages.)
- **WhatsApp checkout in demo mode:** since there is no backend to issue an
  order token, the checkout falls back to building the wa.me message directly
  in the browser (the same format as before) so orders can still be demoed.
  When a live backend is present, the secure server-validated flow is used.


### 1.7 Load-test results (measured on this stack)
Apache 2.4 + PHP 8.4 + MariaDB, default settings:

```
Static homepage, 100 concurrent users:   9,066 req/s   0 failed
Stylesheet,      150 concurrent users:   9,492 req/s   0 failed
Cached API,      100 concurrent users:   1,429 req/s   (extra requests beyond
                                       100/min from ONE IP correctly return 429
                                       — the requested rate limit)
```

So the site comfortably serves **hundreds of concurrent users**. Each visitor
gets their own 100-token bucket; the cache keeps database load at ~1 query per
60 s. For very high traffic, enable PHP OPcache and add a CDN (Cloudflare) —
the README's deployment notes cover this.

---

## 2. Folder structure
├── index.html                 # homepage (design untouched)
├── pages/                     # catalog, product, contact, care-guide, shipping-returns
├── css/style.css              # original stylesheet, untouched
├── js/
│   ├── config.js              # NOW: async loader of /api/site.php (no mock data!)
│   ├── storage.js  cart.js  main.js  catalog.js  product.js
├── images/
│   ├── products/              # product photos (all WebP)
│   ├── categories/            # category tiles (all WebP)
│   ├── hero/  heritage/  logo/
├── api/
│   ├── site.php               # public cached config API
│   └── order-token.php        # WhatsApp anti-abuse order endpoint
├── includes/                  # db.php, RateLimiter.php, Cache.php, Auth.php, upload.php, bootstrap.php
├── cms/                       # ⬅ THE CMS (separate folder)
│   ├── index.php              # login
│   ├── dashboard.php          # portal shell
│   ├── api.php                # CMS JSON API (role + CSRF enforced)
│   ├── css/admin.css          # admin styling
│   └── js/cms.js              # admin app
├── sql/seed.sql               # ⬅ everything: schema + all content + users
├── sql/schema.sql             # structure only (same tables, no data)
├── sql/shared-hosting.sql     # ⬅ shared-hosting build: tables + data ONLY
│                              #   (no CREATE DATABASE/USER/GRANT — generated)
├── cache/                     # writable file-cache (created automatically)
├── logs/                      # login debug log (writable)
├── check.php                  # ⬅ environment checker (run after deploying, then delete)
├── deploy/
│   ├── devibangles-apache.conf      # two-port Apache example (8081/8082)
│   ├── DEPLOY-CYBERPANEEL.md        # ⬅ full VPS+CyberPanel & local PC + phpMyAdmin guide
│   └── DEPLOY-INFINITYFREE.md       # ⬅ shared hosting (InfinityFree/cPanel) guide
├── .htaccess                  # gzip, browser cache, security headers
└── README.md
```

---

## 3. Installation (your own server / phpMyAdmin)

> **👉 Hosting on shared hosting (InfinityFree, 000webhost, cPanel) — read
> `deploy/DEPLOY-INFINITYFREE.md` first.** Those hosts do **not** allow
> `CREATE DATABASE`, and they prefix your database name with your account
> (`if0_42851776_fazhon`), so importing `sql/seed.sql` fails with
> `#1044 - Access denied for user … to database '…'`. Create the database in
> your control panel and import **`sql/shared-hosting.sql`** instead — it is
> the same schema and data with every privileged statement removed
> (regenerate it any time with `php tools/build-shared-sql.php`). You will
> also need to set `DB_HOST` to the MySQL hostname your panel shows you
> (`sqlXXX.infinityfree.com`) — **not** `localhost`.

> **👉 For step-by-step VPS + CyberPanel or local PC + phpMyAdmin setup, read
> `deploy/DEPLOY-CYBERPANEEL.md` — a complete walkthrough: buying/configuring
> the VPS, installing CyberPanel, pointing DNS, creating the website, uploading
> the files, creating the database + phpMyAdmin import, permissions, PHP/WebP
> settings, **email mailboxes + SPF/DKIM/DMARC**, **Let's Encrypt SSL**, the
> go-live checklist and a troubleshooting table. After deploying, open
> `check.php` in your browser — it verifies PHP, extensions, DB and folder
> permissions in one page.**

### ⚡ Quick local setup (XAMPP / WAMP / Laragon) — 4 steps

1. **Install XAMPP** (Apache + MySQL + PHP + phpMyAdmin) and start **Apache**
   and **MySQL** from the XAMPP control panel.
2. **Copy the project folder** into your web root:
   `C:\xampp\htdocs\` (keep the folder name simple, no spaces — e.g. `devibangles`).
3. **Import the database:** open `http://localhost/phpmyadmin` → **Import** →
   choose **`sql/seed.sql`** → **Go**. This one file creates the database, all
   7 tables, the seed data **and the MySQL user** the app connects with.
4. Open **`http://localhost/devibangles/check.php`** — it should say
   **"All checks passed"**. Then the store is at
   `http://localhost/devibangles/` and the CMS at
   `http://localhost/devibangles/cms/`.

> **If you see "Site content could not be loaded":** the database connection
> failed. Open `check.php` — it tells you exactly which credentials connected.
> This build **auto-falls-back to XAMPP defaults** (`root` with no password),
> so it works even if you never created the app user. If you renamed the
> database in phpMyAdmin, update the four `DB_*` constants in
> `includes/db.php` to match.

Requirements: **PHP 8.0+** with `pdo_mysql`, `gd` (WebP), `mbstring`, `session`; **MySQL 5.7+/MariaDB 10.3+**.

1. **Copy** the `devibangles/` folder into your web root (e.g. `/var/www/html/`).

2. **Create the database** — the SQL files create everything (database, all 7
   tables with indexes/foreign keys, AND the seed data):
   - **All-in-one:** `sql/seed.sql` — schema + data in one import.
   - **Structure only:** `sql/schema.sql` — just the tables (useful if you want
     to import data separately, or review the schema in phpMyAdmin's SQL tab).
   - phpMyAdmin: **Import** → choose `sql/seed.sql` (or `schema.sql`) → Go.
   - CLI: `mysql -u root -p < sql/seed.sql`

3. **Set DB credentials** in `includes/db.php` (host, name, user, password) to
   match the MySQL user your site will use. Make sure that user has full rights
   on the `devibangles` database.

4. **Permissions** — the web server must be able to WRITE to three runtime
   folders (uploads, the file cache, and the debug log):
   ```bash
   chown -R <your-user>:www-data images cache logs
   chmod -R 775 images cache logs
   ```
   Without this, photo uploads fail with "WebP conversion failed" and the
   public API cache silently stops persisting (the site still works, just
   rebuilds from the database on every request).

5. **Apache** (recommended): the included `.htaccess` handles gzip + caching.
   Enable `mod_rewrite`, `mod_headers`, `mod_expires`, `mod_deflate`.
   If your host uses nginx, port the equivalent rules.

6. **Visit** `https://yourdomain.com/` (store) and `https://yourdomain.com/cms/` (admin).

Default CMS logins (**change them immediately** — also delete/replace them in
`sql/seed.sql` before going live if you re-import):

| Role | Username | Password | Can do |
|---|---|---|---|
| admin | `admin` | `admin123` | everything |
| client | `client` | `client123` | edit products & content (no create/delete) |

### Quick test with PHP's built-in server (no Apache)
```bash
cd devibangles
php -S 0.0.0.0:8081
# store:  http://localhost:8081/
# CMS:    http://localhost:8081/cms/
```

> **Note:** PHP's built-in server is single-threaded — fine for local testing,
> but for real traffic (or the live preview) use Apache. It is not recommended
> for production.

### Recommended: Apache (two-port setup, like the live preview)
```apache
# /etc/apache2/sites-available/devibangles.conf  (example)
<VirtualHost *:8081>  # storefront
  DocumentRoot /home/user/devibangles
  <Directory /home/user/devibangles>
    AllowOverride All
    Require all granted
  </Directory>
</VirtualHost>

<VirtualHost *:8082>  # dedicated CMS portal
  DocumentRoot /home/user/devibangles/cms
  Alias /images /home/user/devibangles/images   # so CMS image previews work
  SetEnv DB_STORE_URL http://localhost:8081     # "View store" link target
  <Directory /home/user/devibangles/cms>
    AllowOverride All
    Require all granted
  </Directory>
</VirtualHost>
```

Ports used in this project:
| Port | Purpose | URL |
|---|---|---|
| 8081 | Storefront | `http://host:8081/` |
| 8082 | **CMS portal** (login at the root) | `http://host:8082/` |

On shared hosting, the CMS simply lives at `/cms/` inside the site (e.g.
`https://yourdomain.com/cms/`) — no extra port needed; the "View store" link
automatically uses `../index.html` unless `DB_STORE_URL` is set.

---

## 4. Day-to-day use

**CMS sidebar:** the dark sidebar is an **always-visible sticky rail** — it
never slides off-screen and never needs to be "opened". It defaults to
**icon-only mode** (compact 68px); hover any icon to see its name, and use the
**« Minimize / » Expand** button at the bottom to toggle between icons and full
labels. Content always sits beside the rail, and picking a section keeps the
nav in place. Your collapsed/expanded choice is remembered between visits.

**CMS is fully mobile-responsive:** tables (Products, Categories, Users,
Orders) turn into stacked labelled cards on phones, the topbar fits, modals
and forms stack, the image library goes 2-column, and the icon rail stays on
screen — zero horizontal overflow down to 320px wide screens.

> **CMS login is enabled.** Sign in at `/cms` (or the CMS port) with the
> seeded credentials: **admin / admin123** (full authority) or
> **client / client123** (edit products & content). Change them after first
> login (CMS → Users).

- **Add a product**: CMS → Products → *+ Add product* → fill the form →
  upload a photo (auto WebP) → Save. It appears on the store immediately.
- **Image Library**: CMS → **Image Library** shows every image uploaded through
  the CMS (thumbnails, size, dimensions), grouped with per-folder counts
  (products, categories, hero, heritage, logo…). Admins can upload straight
  from there; anyone can click an image to **copy its path**. The
  **"📚 Library…"** button inside product/category/content image fields opens
  the library as a picker — choose an image and it fills the field instantly.
- **Hide a product** (e.g. out of stock): toggle its switch in Products —
  clients can do exactly this and nothing else.
- **Edit offers / banners / trust badges / hero / footer**: CMS → Content & Pages.
- **Edit Care Guide / Shipping & Returns / Contact page text**: CMS → Content & Pages → tab.
- **See who is ordering**: CMS → Orders / Abuse. Block a suspicious IP with one click.
- **Tune limits**: CMS → Settings (rate limits, cache TTL, blocked IPs, maintenance mode).
- **Clear cache**: top-right "Clear cache" button (also auto-purged on every save).

---

## 5. Important notes

- **Images**: all 16 product photos, all 10 category tiles, the hero banner and
  the heritage image are real photographs, auto-converted to WebP. Replace any
  of them anytime from the CMS (upload → automatic WebP conversion → the store
  updates instantly).
- **The old `config.js` mockups are gone.** The frontend loads everything from
  `api/site.php`. If the site is opened without PHP/MySQL it shows a clear
  "content could not be loaded" notice instead of fake data.
- **WhatsApp order reference**: every order message now includes an `Order Ref`
  (e.g. `DB-7B12CF33`) so you can trace customer chats back to the order log.
- **Rate limiting is per IP + per device** (a device cookie), not per browser
  refresh. Deleting cookies resets the device part but the IP part remains.
- **Blocked IPs** are also blocked from the CMS, so an abusive visitor cannot
  log in.
- **Security**: prepared statements everywhere, bcrypt passwords, CSRF tokens
  on every CMS write, session hardening, honeypot, input validation.
- **Deployment hardening** (production): change default passwords, force
  HTTPS (the CMS sessions already prefer secure cookies over HTTPS), enable
  PHP OPcache, optionally put Cloudflare in front, back up the `cache/` dir's
  absence is fine (it rebuilds).

---

## 5.1 Troubleshooting — CMS login

The CMS login needs **cookies** (PHP sessions). If you enter the correct
credentials but get bounced back, the login page now tells you exactly why:

| Message you see | Meaning / fix |
|---|---|
| "Invalid username or password" | Wrong credentials (defaults: `admin`/`admin123`, `client`/`client123`). |
| "Too many login attempts…" | The login rate limiter tripped (10 attempts per ~minute, refills gradually). Wait the suggested seconds and retry. |
| "The session cookie did not reach the server…" | Cookies are disabled, or the site is embedded in a context that blocks them (private mode, strict third-party blocking, some preview panes). Enable cookies for this site, or open the CMS in a normal browser tab. |
| "Your login did not stick…" | The session cookie was set but lost on the redirect — same cookie cause as above. |

Technical notes for developers:
- The session cookie is sent in TWO variants over HTTPS: a normal
  `SameSite=None; Secure` cookie AND a **CHIPS `Partitioned`** variant. The
  Partitioned cookie is stored and sent in **cross-site iframes even when the
  browser blocks third-party cookies** (Chrome 114+, Firefox 111+, Safari 17+
  ignore it gracefully). This is what makes CMS login work inside an embedded
  preview pane. On plain HTTP the cookie falls back to `SameSite=Lax`.
- HTTPS is detected from direct TLS, `X-Forwarded-Proto`/`X-Forwarded-SSL`/
  `X-Forwarded-Scheme`/`X-ARR-SSL` headers, Cloudflare's `CF-Visitor`, and
  known preview-proxy hostnames (`.e2b.app`), so the right cookie flags are
  used even behind a proxy that forwards plain HTTP upstream.
- After login the session id is regenerated and the cookies are re-sent with
  the new id, so the session survives inside the iframe (a stale cookie would
  silently lose the login).
- The login page verifies that the session cookie actually comes back on
  submit — if not, it tells you cookies are blocked instead of failing
  silently. Login attempts are logged to `logs/login-debug.log` for
  troubleshooting.

---

## 5.2 Troubleshooting — site stuck on the loading screen

If the page ever stays on the "DEVI BANGLES" loader or shows an empty page:

1. The loader is a **page-lifecycle element** — it dismisses on its own after
   the page loads (hard 3s cap), independent of the database. It cannot get
   stuck waiting for data.
2. The config loader has an **8-second fetch timeout** — if `api/site.php` is
   unreachable, the site shows a clear "Site content could not be loaded"
   notice instead of hanging.
3. Most common real cause: **the database isn't imported or DB credentials in
   `includes/db.php` are wrong** — `api/site.php` returns an error, the fetch
   fails, and the notice explains it. Check `api/site.php` in the browser.

---

## 6. Database quick reference

| SQL file | Contents |
|---|---|
| `sql/schema.sql` | Structure only — creates the database + all 7 tables (indexes, foreign keys) |
| `sql/seed.sql` | Everything — same schema **plus** all seed data (settings, 10 categories, 16 products, 2 users, 3 pages) |

| Table | Purpose |
|---|---|
| `settings` | key/value JSON config (shop, contact, hero, trust, heritage, CTA, footer, rateLimit, cache, blockedIps, maintenance) |
| `categories` | the 10 collections (Bangles, Necklaces, Earrings, Accessories, Harams, Chains, Anklets, Bracelets, Rings, Combo Sets) |
| `products` | products (category FK, price, webp image, badge, featured, active) |
| `users` | CMS accounts (role admin/client, bcrypt password hashes) |
| `rate_limit_buckets` | persistent token buckets |
| `order_intents` | WhatsApp order audit log (anti-abuse) |
| `pages` | editable static-page content |

Questions? The CMS has tooltips and hints on most pages.
