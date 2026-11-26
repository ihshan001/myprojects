# Devi Bangles on InfinityFree (free shared hosting)

A step-by-step fix for the exact error you hit, plus the full deployment path
for a host that does **not** let you create databases.

---

## ⚡ Quick start — the whole deployment in 4 steps

This repo is pre-configured for **this** InfinityFree account
(`if0_42851776` / `sql205.infinityfree.com` / `if0_42851776_fazhon`). Your only
manual job is typing the MySQL password.

1. **Create the database** in the control panel → **MySQL Databases** → name it
   `fazhon` → InfinityFree makes it **`if0_42851776_fazhon`**. (Already done?
   Skip.)
2. **Upload the whole project** into `htdocs` (all files, keeping folders).
3. **Import the data:** phpMyAdmin → **Import** → choose
   **`sql/shared-hosting.sql`** → **Go**. It selects the database itself, so
   there is no “click the DB first” step, and it is safe to re-run.
4. **Fill in the password:** edit `.env` in `htdocs`, replace
   `PUT_YOUR_MYSQL_PASSWORD_HERE` with your MySQL password. Nothing else in
   `.env` needs changing.

Then open **`http://your-site.com/check.php`** — it should be all green. If
anything is wrong it names the exact file and value to fix. Delete `check.php`
once it is green, and change the default CMS password (`admin` / `admin123`).

Everything below explains the details and the errors you already met.

---

## 0. TL;DR — why your import failed

```
#1044 - Access denied for user 'if0_42851776'@'192.168.%' to database 'fazhon'
```

Three separate things are going on, and all of them are normal for shared
hosting:

| # | What you tried | Why it fails on InfinityFree |
|---|----------------|------------------------------|
| 1 | `CREATE DATABASE IF NOT EXISTS fazhon` | Your MySQL user's rights are scoped to databases matching **`if0_42851776_%`**. Any name outside that pattern is a database that isn't yours → `#1044`. |
| 2 | The name `fazhon` | Your database can never be called `fazhon`. Created in the panel, “fazhon” becomes **`if0_42851776_fazhon`** — and because that matches the pattern, `CREATE DATABASE IF NOT EXISTS` / `USE` are then accepted (as no-ops, since the panel already made it). |
| 3 | `CREATE USER` / `GRANT` / `FLUSH PRIVILEGES` (also in `seed.sql`) | Creating users needs the **global** `CREATE USER` privilege, which no database-scoped grant includes → `#1227` / `#1044`, and phpMyAdmin **stops at the first error**, so nothing below it gets imported. |

So: **don't create the database from SQL.** Create it in the control panel, then
import a version of the dump that contains *only* tables and data. That file is
already generated for you: **`sql/shared-hosting.sql`**.

> The app also does **not** connect with `DB_HOST=localhost` on InfinityFree —
> see §4.

### "But I already edited the file — I renamed the database and user…"

Renaming is not enough, and this is the part that catches everyone. You have to
**delete** those statements, not rename them. Both of these still fail with the
exact same `#1044` message, whatever you call the database:

```sql
CREATE DATABASE IF NOT EXISTS `fazhon` …;   ← denied: you hold no CREATE privilege
USE `fazhon`;                               ← denied: `fazhon` is not yours to use
CREATE USER IF NOT EXISTS 'fazhon'@'localhost' …;
GRANT ALL PRIVILEGES ON `fazhon`.* TO 'fazhon'@'localhost';
FLUSH PRIVILEGES;
```

Two independent reasons, and fixing only one changes nothing:

1. **The privilege does not exist.** Your MySQL user `if0_42851776` is a plain
   account user on a shared server — it has rights on *its own databases and
   nothing else*. It can never create a database, a user, or grant anything,
   whatever the name is. `#1044` is MySQL's "you don't hold this privilege".
2. **The name can never be `fazhon`.** InfinityFree prefixes everything with
   your account, so the panel turns "fazhon" into **`if0_42851776_fazhon`**.
   A bare `fazhon` is simply a database that does not belong to you — even the
   `USE` is denied.

Which is why a hand-edited file usually still stops on line 1 (or, if you
deleted only the `CREATE DATABASE`, on the `USE` — same message). Verified on
the edited file you posted: running it through
`php tools/build-shared-sql.php` removes exactly those five statements and
changes nothing else.

> **Why renaming it to the prefixed name appeared to fix the schema import:**
> it did — but not because you were granted permission to create databases.
> The database already existed (you created it in the panel) and the name now
> matched `if0_42851776_%`, so `CREATE DATABASE IF NOT EXISTS` became a no-op
> and `USE` was allowed. `CREATE USER` / `GRANT` are still denied no matter
> what you call them, and that is the wall you hit on `seed.sql`: it is the
> **same file plus data**, so it fails one statement later.

---

## 1. Create the database in the control panel

1. Log in to the **InfinityFree client area** → open your hosting account.
2. Go to **MySQL Databases** (or *Databases → MySQL Databases*).
3. Under *Create New Database*, type `fazhon` → **Create Database**.
4. InfinityFree creates **`if0_42851776_fazhon`**. Write that exact name down —
   the prefix is mandatory and is the whole reason for the `#1044` error.

While you are on that screen, note these four values (they are also listed
under **MySQL Details** / in the account sidebar):

| Setting | Example | Notes |
|---|---|---|
| MySQL Hostname | `sql305.infinityfree.com` | **not** `localhost`. Yours will have a different number. |
| MySQL Database | `if0_42851776_fazhon` | prefixed name from step 4 |
| MySQL Username | `if0_42851776` | the account user — you do not get to create another one |
| MySQL Password | — | your **hosting account password**: client area → your account → *Account Password* → **Show**. (Not your client-area login password.) |

> New accounts: the MySQL hostname can take a few hours to resolve after the
> database is created. If `check.php` says “unknown host”, wait and retry.

---

## 2. Import the SQL — three options

### Option A (recommended): import `sql/shared-hosting.sql`

This file is checked into the repo and contains **only**
`SET NAMES utf8mb4;`, `USE \`if0_42851776_fazhon\`;`, `CREATE TABLE …` and
`INSERT … ON DUPLICATE KEY UPDATE` — no `CREATE DATABASE`, no `CREATE USER`, no
`GRANT`. It is safe on every shared host, and because it selects the database
itself you don't even have to click it in the sidebar first. Re-importing it
will not duplicate data.

1. Open **phpMyAdmin** from the control panel.
2. **Import** → *Choose File* → `sql/shared-hosting.sql` → **Go**.
3. You should see green ticks and end up with 7 tables:
   `settings`, `categories`, `products`, `users`, `rate_limit_buckets`,
   `order_intents`, `pages` — with 16 products and 10 categories in them.

### Option B: run the generator on the server (no PHP on your PC)

1. Upload `tools/build-shared-sql.php` along with `sql/seed.sql`.
2. Temporarily remove `tools` from the blocked list in `.htaccess`
   (the line `RewriteRule ^(cache|logs|sql|tools)(/|$) - [F,L]`) or rename the
   file to something outside those folders.
3. Visit `http://your-site.com/tools/build-shared-sql.php` — it streams the
   cleaned SQL to your browser as a download.
4. Import that file as in Option A, then **delete the script and restore the
   `.htaccess` rule** (it exposes your seed data, including CMS password
   hashes).

### Already imported `schema.sql` (structure only) and now need the data?

That is the normal two-file route, and it is fine — the tables already exist.
Just import **`sql/shared-hosting.sql`** the same way (click the DB in the left
sidebar → Import → Go). It is safe to run over existing tables:

- every `CREATE TABLE` is `IF NOT EXISTS` → skipped, your tables are untouched;
- every `INSERT` ends in `ON DUPLICATE KEY UPDATE` → rows are written once, and
  re-importing later just refreshes them instead of duplicating.

You will end up with 11 settings, 10 categories, 16 products, 2 CMS users and
3 pages. Sanity check in phpMyAdmin → **SQL** tab:

```sql
SELECT (SELECT COUNT(*) FROM categories) AS categories,
       (SELECT COUNT(*) FROM products)   AS products,
       (SELECT COUNT(*) FROM users)      AS users;
-- expect 10, 16, 2
```

### Option C: strip the statements yourself

If you would rather edit `sql/seed.sql` by hand, delete this block and keep
everything from `CREATE TABLE IF NOT EXISTS \`settings\`` onwards:

```sql
CREATE DATABASE IF NOT EXISTS `if0_42851776_fazhon` …;   ← delete
USE `if0_42851776_fazhon`;                               ← delete
CREATE USER IF NOT EXISTS 'fazhon'@'localhost' …;        ← delete
GRANT ALL PRIVILEGES ON `fazhon`.* TO 'fazhon'@'localhost';  ← delete
FLUSH PRIVILEGES;                                        ← delete
```

Note that renaming `CREATE USER` / `GRANT` to the prefixed name does **not**
help — creating users is a server-level privilege that shared hosting never
grants. Those two lines must go.

Regenerate the file any time with: `php tools/build-shared-sql.php`.

---

## 3. Upload the site

Upload the whole project into **`htdocs`** on InfinityFree (File Manager or
FTP). Your `htdocs` should look like:

```
htdocs/
├── index.html
├── check.php
├── .htaccess
├── .env            ← you create this in step 4 (do NOT commit it)
├── api/
├── cms/
├── includes/
├── js/  css/  images/  pages/  perfume/
├── cache/  logs/
└── sql/            ← optional on the server; blocked by .htaccess
```

Set folder permissions (**FTP client → right-click → CHMOD**):

| Folder | CHMOD | Why |
|---|---|---|
| `images/` | 755 | CMS photo uploads (WebP conversion) |
| `cache/` | 755 | file cache |
| `logs/` | 755 | login debug log |

InfinityFree runs PHP as your account, so 755 is enough (777 is refused and
never needed). Files stay 644.

> **Dotfiles!** `.env` and `.htaccess` start with a dot, and several FTP clients
> hide or skip them by default. If the site behaves as if there is no
> configuration at all, check that `.env` and `.htaccess` actually arrived in
> `htdocs` (File Manager shows them; in FileZilla enable
> *Server → Force showing hidden files*).

---

## 4. Point the app at your database

**`.env` is already in the repo, pre-filled for this account.** Upload it with
everything else, then edit the single line you need to change:

```ini
DB_HOST=sql205.infinityfree.com        ← already set (your MySQL hostname)
DB_NAME=if0_42851776_fazhon            ← already set (the prefixed name)
DB_USER=if0_42851776                   ← already set (the account user)
DB_PASS=PUT_YOUR_MYSQL_PASSWORD_HERE   ← ⬅ REPLACE THIS with your MySQL password
```

The password is the one under **MySQL Details** in the client area (it is the
same as your hosting **account password** — *Account Password → Show* — not
your client-area login). If you are starting from scratch, the four lines above
are all you need; copy them into a new `.env` in `htdocs`.

`includes/env.php` reads it on every request (`api/`, `cms/` and `check.php`
all go through `includes/bootstrap.php`). If `.env` is missing, the app falls
back to the XAMPP defaults in `includes/db.php`, which do not exist on
InfinityFree — so a missing or wrong `.env` is the usual cause of
“Site content could not be loaded”. Left the placeholder in? `check.php` calls
it out by name.

If your host ignores `.env` (some do), edit the four `define()` lines at the top
of `includes/db.php` instead — same four values.

> **Security:** `.env` sits inside `htdocs`. The shipped `.htaccess` now denies
> web access to `.env`, `.git`, `*.sql` and `*.log`. Verify it works by opening
> `http://your-site/.env` — you should get **403 Forbidden**, not a file
> download.

---

## 5. Verify

Open **`http://your-site.com/check.php`**. Everything should be green, in
particular:

- *Database connection + schema* → `connected to "if0_42851776_fazhon" as
  configured (if0_42851776) — tables: 7 (products: 16)`
- *GD WebP support* → required for CMS photo uploads
- *Writable: images / cache / logs*

If a row is red, it tells you which file and which value to fix — including two
guards added for this setup:

| Red row | Fix |
|---|---|
| *MySQL password set* | `.env` still contains `PUT_YOUR_MYSQL_PASSWORD_HERE` — replace it. |
| *Database name prefix* | `DB_NAME` must start with `if0_42851776_` on this host. |

Then open the store (`/`) and the CMS (`/cms/` — default login `admin` /
`admin123`, **change it immediately** under CMS → Users).

When everything is green, **delete `check.php`** from the server.

---

## 6. Where CMS uploads are saved

Every photo you upload through the CMS is validated, resized to 1200 px,
re-encoded as WebP and written to **`images/<folder>/`** — and that relative
path (`images/products/bangle-010.webp`) is what gets stored in the database
and used by the storefront.

| You upload from | Saved to | Stored in the DB as |
|---|---|---|
| Products → photo | `images/products/` | `images/products/<slug>-<id>.webp` |
| Categories → photo | `images/categories/` | `images/categories/<slug>-<id>.webp` |
| Content → Hero | `images/hero/` | `images/hero/<slug>-<id>.webp` |
| Content → Heritage | `images/heritage/` | `images/heritage/<slug>-<id>.webp` |
| Content → Shop logo | `images/logo/` | `images/logo/<slug>-<id>.webp` |
| Image Library → Upload | the folder you pick in the dialog | `images/<folder>/…` |

The allowed folders live in one place — `ImageUploader::FOLDERS` in
`includes/upload.php` — and both the CMS and the API read that same list, so an
upload can never be filed somewhere else. An unknown folder is rejected with a
clear message rather than silently redirected.

Two safeguards were added while wiring this up:

- The destination folder is checked for existence **and** writability before the
  conversion, so a permission problem says *“images/hero/ is not writable —
  CHMOD it to 755”* instead of the old, very misleading
  *“WebP conversion failed. Is GD built with WebP support?”*
- `check.php` now lists **every** upload folder with its writability, so you can
  confirm the whole set in one page before you upload anything.
- GIFs and 8-bit PNGs are converted to true colour before encoding —
  `imagewebp()` refuses palette images, which used to make **every GIF upload
  fail**. Transparency is preserved (the GIF's transparent colour index is
  carried over as a fully transparent pixel), so logos and cut-outs don't get a
  black background.

If an upload still fails: `imagewebp()` needs **GD with WebP support**
(`check.php` → *GD WebP support*), and the file must be under 8 MB
(InfinityFree's `upload_max_filesize` may be lower — check the panel).

---

## 7. InfinityFree-specific gotchas

| Symptom | Cause / fix |
|---|---|
| `#1044 - Access denied … to database 'fazhon'` | The file still contains `CREATE DATABASE` / `USE fazhon` / `CREATE USER` / `GRANT`. Delete ALL of them (renaming is not enough) and select the prefixed DB in phpMyAdmin first — or just import `sql/shared-hosting.sql` (§2). |
| `#1044` even after deleting `CREATE DATABASE` | A leftover `USE \`fazhon\`;` produces the identical message. Delete it too. |
| `#1142 - CREATE command denied to user …` | Same cause, different code: the file still tries to `CREATE USER` / `GRANT`. |
| `#1227 - Access denied; you need (at least one of) the CREATE USER privilege(s)` | The `CREATE USER` line in `seed.sql`. Delete it (renaming won't help) — or import `sql/shared-hosting.sql`. |
| Import stops with a red error and **no rows** are inserted | phpMyAdmin aborts on the first error. The statements above it succeeded; the one shown failed, and everything below never ran. Fix the file and re-import. |
| `#1044` on `USE \`if0_42851776_fazhon\`` | That exact database does not exist yet — create it in the control panel (MySQL Databases) first. |
| `#1045 - Access denied for user … (using password: YES)` | Wrong password: it is the **hosting account password**, not the client-area password. If you see this on the site itself, `DB_PASS` in `.env` is probably still `PUT_YOUR_MYSQL_PASSWORD_HERE`. |
| Site says “demo mode” / red dot on the cart icon but phpMyAdmin shows the data | The app cannot connect, so `js/config.js` fell back to its bundled demo data. Check `.env` was uploaded (dotfile!) and run `check.php`. |
| `SQLSTATE[HY000] [2002]` / *Unknown MySQL server host* | `DB_HOST=localhost` — use `sqlXXX.infinityfree.com`. New accounts: wait a few hours for DNS. |
| `No database selected` | You imported without clicking the database in the phpMyAdmin sidebar first. |
| Site shows “demo mode” | The API could not reach the DB, so `js/config.js` fell back to its bundled demo data. Run `check.php`. |
| Uploads fail with “WebP conversion failed” | `images/` not writable (CHMOD 755), or GD lacks WebP on that PHP version — pick another PHP version in the control panel. |
| Works locally, fails live | Different PHP version. Check **PHP version** in the control panel; the app needs PHP 8.0+. |
| phpMyAdmin import says “file too large” | Split the file, or use the generator's web mode (Option B) which is still only ~22 KB. |
| CMS is reachable from anywhere | Set `ALLOWED_CMS_IPS` / `ALLOWED_CMS_EMAILS` in `.env`, and keep `AUTH_ENABLED=true`. |

Other limits worth knowing: no SSH, no cron (the CMS cache cleans itself), no
outbound SMTP, ~50 000 file limit and a daily hit limit on free plans — the
site has a file cache and serves WebP images precisely to stay well inside
those limits.

---

## 8. Moving to your own server later

Nothing above is InfinityFree-specific except the four credential values. On a
VPS or XAMPP you can keep using `sql/seed.sql` (it creates the database, tables
and app user in one go) — see `README.md` §3 and
`deploy/DEPLOY-CYBERPANEEL.md`.
