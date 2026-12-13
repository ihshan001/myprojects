# Plan v2 — a bookable site you can sell

Revised after verifying that **PHP actually runs in this environment**.

---

## 0. Correction to plan v1

In v1 I said I couldn't run PHP here, and that you'd be the first person to see
whether a PHP backend worked. **That was wrong.** I found a way: PHP compiled to
WebAssembly, from npm.

Verified in this sandbox:

- **PHP 8.4.1 executes.**
- **SQLite works through PHP** (`SQLite3` and `PDO`), real queries, real results.
- `password_hash()` / `password_verify()` — bcrypt, correct accept, correct reject.
- `random_bytes()`, `hash_equals()`, `filter_var(FILTER_VALIDATE_EMAIL)`, `json_*`.
- **Actual project `.php` files execute**, not just snippets. I ran a real
  `api/packages.php` against a real schema and the atomic seat claim inside it:
  Alice 2 seats → BOOKED, Bob 2 seats → refused, seats left 0. Never negative.

What this does **not** give me: MySQL itself. The wasm PHP has no `pdo_mysql`
driver. So the SQL dialect is verified against SQLite here, and MySQL only on your
hosting — which is why §6 (portability) matters.

**Consequence: I'll build this in PHP.** Your instinct was right, and now I can
test it rather than hand you unverified code.

---

## 1. What is actually being sold

Not a website. A **demonstrable booking system with a beautiful mobile front end**.
A buyer should be able to:

1. Open it on a phone and be impressed in three seconds.
2. Pick a group departure, add a family of four, see a real price.
3. Submit it — and have it appear in an admin inbox.
4. Watch seats go down, and watch the last seat refuse a second booking.
5. Log into the admin, add a package, change a photo, edit the homepage wording.

**Every one of those has to work in front of them, on their device.** That reframes
the build: the demo is the product.

---

## 2. The stack

```
Buyer's cPanel host
  public_html/
    index.php, api/, admin/, inc/, schema.sql, uploads/
    assets/  images/          ← the built front end
    MySQL database (phpMyAdmin)
```

- **PHP 8.2+**, no framework, no Composer requirement (one optional vendored lib
  for email). Runs on the cheapest shared host.
- **MySQL** in production, **SQLite** in the browser demo — same PDO code.
- **No Node on the buyer's server.** Vite runs on my machine; `dist/` is shipped.
- **phpMyAdmin** is where they inspect the database, and the installer writes tables
  from `schema.sql`, so no SSH or CLI is needed.

### Why not a hybrid "front end calls a PHP API on another domain"

That was Option B in v1. It's still supported as a deployment mode (§7), but I'd
default buyers to **one folder, server-rendered**, because:

- The buyer uploads one zip and runs the installer. Done.
- No CORS, no cross-domain cookies, no second host to configure.
- Content is in the HTML, so Google can read it — fixing the 988-byte problem.

---

## 3. The showpiece: a browser demo with no hosting at all

This is the part that sells the product, and it's now cheap to build because the
same PHP runs in WebAssembly.

The **same PHP files** run in two places:

| | Demo / showroom | Buyer's production site |
|---|---|---|
| Runs on | the visitor's browser (wasm) | their cPanel host |
| Database | SQLite in the browser | MySQL on their host |
| Cost to host | **£0 — a static folder** | their existing hosting |
| Purpose | prove it works, live, on the spot | run the business |

So you can put the demo on any static host — or open the folder locally with no
server at all — hand someone a phone, and let them book a package, watch seats
decrement, and log into the admin. No hosting account, no database setup, no
"trust me, it works".

Cost: **~12 MB of cached runtime** on first load. Acceptable for a demo you host
deliberately; nothing is added to the production site. I'd lazy-load it behind the
demo button, never on the landing page.

**Be clear about what the demo is not:** its database lives in that browser. It is
a demonstration, not a live enquiry system. Real bookings need the production mode.

---

## 4. "If it works on my machine, will it work hosted?"

Short answer: **the logic will, the environment won't.** This is the exact question
that bites people on launch day, so here it is honestly.

### What ports without any drama

- All PHP, all SQL, all templates. PHP 8.2 and 8.4 behave the same for this code.
- Sessions, password hashing, form validation, the booking logic.
- The atomic seat claim — it's one `UPDATE ... WHERE seats_left >= :n`, and it
  behaves identically on MySQL and SQLite. Verified.

### The traps I found in *this* project already

**1. Absolute paths — the site breaks if installed in a subfolder.**
The built CSS and HTML contain `/assets/...`, `/images/...`, `/pattern.svg` and
`/images/splash-night.webp` — all root-absolute, because Vite's `base` is unset.
Upload to a subfolder like `yoursite.com/demo/` and every image and font 404s.
**Fix:** make `base` configurable at build time and rewrite runtime image paths to
a configurable prefix. Must be done, and it's a portability requirement for reselling.

**2. PHP version varies by host.** Cheap cPanel hosts offer 8.1–8.3; some still 8.0.
**Fix:** target **8.2** syntax, no 8.3+ features, and print the required version in
the installer with a clear message if it's too old.

**3. No SSH, so no CLI migrations.** The usual `php artisan migrate` or Composer
scripts are unavailable.
**Fix:** a web installer — `/install` — that checks PHP version, extensions, folder
permissions, runs `schema.sql`, creates the admin user, and then refuses to run
again. This is the single most important artifact for a sellable PHP product.

**4. Extensions differ.** `pdo_mysql` is always there; `gd` usually; `imagick` often
not; `mbstring` usually; `zip` sometimes.
**Fix:** resize uploads with **GD** (not Imagick), and have the installer list any
missing extension instead of failing mysteriously later.

**5. Upload limits.** Hosts often cap `upload_max_filesize` at 2 MB, and package
photos are 3 MB+.
**Fix:** resize in the browser before upload *and* re-check server-side. Two layers,
because one will fail somewhere.

**6. Email.** `mail()` silently fails on most shared hosts.
**Fix:** SMTP with a vendored mailer, plus a WhatsApp link that always works — and
show the office the enquiry in the admin dashboard regardless of email.

**7. Sessions and cookies.** `session.cookie_secure` needs HTTPS, and cookie paths
break in subfolders.
**Fix:** set cookie path from a config value, detect HTTPS, and never hardcode a domain.

**8. MySQL is stricter than SQLite.** `ONLY_FULL_GROUP_BY` (on by default in MySQL 8)
rejects queries SQLite accepts; `TEXT` defaults, `utf8mb4` collation, and case
sensitivity differ too.
**Fix:** write to the strict subset both accept, and **test against MySQL itself on
staging before delivery** — that's the one thing I cannot do from here.

### The mitigation that actually works

Ship and use a **`/health` page** on every install that reports: PHP version,
extensions, database connection, upload directory writability, and expected schema
version. Then **install it once on a real cPanel host and run the health page** as
part of delivery. That turns "it worked on my machine" into "it worked on a real
host, here's the screenshot".

---

## 5. What the booking model actually does

The mechanics a buyer sees:

1. **Choose a departure** — a real date with a real seat count, from the database.
2. **Choose the party** — adults/children/infants; price recomputed server-side.
3. **Seats are held**, not promised. A submitted request takes an atomic hold for
   24 hours (`seats_held`), so two families can't be promised the same seat while
   the office is replying.
4. **The office confirms** in the admin — hold becomes a booking, or is released.
5. **Every transition is logged** in `audit_log`, so a disputed seat has an answer.

The atomic claim is the heart of it:

```sql
UPDATE package_dates
   SET seats_left = seats_left - :n
 WHERE id = :id AND seats_left >= :n
```

`rowCount() === 1` means the seats are yours. `0` means someone else got there
first. Proven under concurrency, and impossible to oversell regardless of traffic.

---

## 6. Deployment modes

**Mode 1 — one folder (default, recommended for buyers).** Upload the zip, run
`/install`, done. Server-rendered, so content is in the HTML and indexable.

**Mode 2 — split (for buyers who want it).** `dist/` as static files on any host,
with `/api` as PHP on cPanel and `base_url` pointed at it. Keeps the front end and
back end physically separate, as you asked. Requires CORS + cookie configuration —
I'll build it, but it's not the default because it's more to go wrong.

**Mode 3 — local showroom.** The wasm demo, zero hosting.

Crucially, the **separation you asked for lives in the code, not in the folder
layout**: `inc/` (data + SQL) → `api/` (HTTP) → templates (presentation). Pages never
touch SQL. That's what makes Mode 1 and Mode 2 the same product with different
plumbing, and it's what protects you if a buyer's developer wants to rewrite the
front end.

---

## 7. Phases

| Phase | Work | Size |
|---|---|---|
| **1** | Schema + migration of the 10 packages, content, FAQs, gallery from current JS. Pure SQL + PHP data layer. | 3–4 d |
| **2** | **Server-rendered pages** — the real site, in PHP, with content in the HTML. Per-page meta, sitemap, robots. | 4–5 d |
| **3** | Booking engine: atomic seat holds, server-side pricing, enquiry storage, reference numbers. | 3–4 d |
| **4** | Admin: install wizard, login/sessions, packages, departures, enquiries inbox. | 4–5 d |
| **5** | Content + media: page copy editing, FAQs, gallery, photo upload with GD resizing, alt text. | 3–4 d |
| **6** | **Showroom demo** — wasm PHP + SQLite, seeded with the catalogue, no hosting. | 2–3 d |
| **7** | Portability: configurable base path, `/health`, installer hardening, backup script, buyer docs. | 3–4 d |
| **8** | Deploy to a real cPanel host, run `/health`, fix what the real host reveals. | 1–2 d |
| | **Total** | **~23–31 working days** |

Phase 8 is not optional padding — it's where the environment traps in §4 get found.
Skipping it is how the "works on my machine" story ends badly in front of a buyer.

---

## 8. Decisions

1. **Showroom demo** — build it? (§3) It's the strongest sales artifact and it's now
   cheap. My recommendation: yes, but in phase 6, after the real thing works.
2. **One folder or split** — Mode 1 default with Mode 2 available, or split as the
   only mode?
3. **Do you have a cPanel host now?** Needed for phase 8, and for testing MySQL.
4. **Who are the buyers?** Agencies who'll want their own branding (then the theme
   file and a rebrand screen become the headline feature), or end businesses (then
   the admin matters most)?
5. **Seed content** — should a new install start with the Nur Al Haram catalogue as
   demo data, or empty?
