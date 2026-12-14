# How we build it

The construction method: folder layout, the order of work, and the rule that keeps
the design alive through the move to PHP.

---

## 1. The decision that makes this safe

The site is currently ~6,500 lines: 2,400 of lit-html templates, 2,300 of CSS,
400 of a motion engine, and the rest data and state. **PHP cannot run lit-html.**
So the obvious path — "port it to PHP" — sounds like a rewrite, and a rewrite of a
design you've refined over three rounds.

It isn't, and I proved why before writing this plan.

`src/motion.js` does not depend on lit at all. It binds to **DOM attributes**:

```
[data-reveal]  [data-count]  [data-count-format]  [data-drift]  [data-hero-copy]
.reveal-group  .d-reveal  .splash  .h-top  .h-hero
```

I ran a test: PHP querying a real database and emitting a package card with those
exact attributes, real `<svg class="ui-icon">` icons, and a real price
(`4,999 SAR → 459,908 LKR` — matching the live site). The output was byte-correct
for what motion.js expects.

**So the split of work is: templates change language, everything else stays.**

| Layer | Lines | Fate |
|---|---|---|
| `styles/` (all CSS) | 2,300 | **Untouched.** Moved into `public/assets/`. |
| `motion.js` | 401 | **Untouched.** Served as a plain script. |
| `catalog.js` / `content.js` | 214 | **Becomes database rows** via a migration script. |
| templates | 2,400 | **Rewritten** as PHP, emitting identical markup. |
| `state.js` (localStorage) | 112 | Replaced by real server sessions. |
| `ui.js` (icon map) | 144 | Becomes `inc/icons.php` — same names, same SVG. |

Roughly **2,700 lines of proven design work carry over untouched.** What gets
rewritten is markup, and markup is the cheap part — especially since I can diff the
rendered HTML against the current build and keep going until it matches.

That comparison is the build's safety net: **PHP output vs current lit output, on
the same URL, until the pixels are identical.**

---

## 2. Folder layout

Separation lives in the code, not in the folders — so one folder can still be a
clean three-layer system.

```
HandU/
  src/                    ← CURRENT front end. Stays until the new site matches.
    styles/               ← moves to public/assets/ unchanged
    motion.js             ← moves to public/assets/ unchanged
    pages/, site/         ← lit templates: the reference to match against
  public/                 ← still the Vite source for assets
    images/

  site/                   ← NEW: the PHP product
    public/               ← this is what you upload to the buyer's host
      index.php
      health.php
      assets/             ← built CSS/JS from Vite (copied at build time)
      images/
      uploads/            ← writable: package photos
    app/
      bootstrap.php       ← config, DB connection, session, autoload
      support/            ← helpers: escaping, pricing, references, mail
      data/               ← ONLY place with SQL
        packages.php
        content.php
        enquiries.php
        users.php
      http/               ← routes, request parsing, CSRF, rate limits
    views/                ← markup only; no SQL, no queries
      layout/  pages/  admin/  partials/
    admin/                ← CMS screens (thin controllers → views)
    database/
      schema.sql          ← the single source of truth
      seed.sql            ← the catalogue as demo data
    install/              ← web installer (no SSH needed)
    tests/
  preview/                ← existing screenshot/motion guards, now pointed at PHP
```

Three rules, enforced by script (§7):

1. **`views/` contains no SQL.** Ever. Data arrives as arrays.
2. **`app/data/` is the only place that writes SQL.**
3. **No design literals in views** — classes only. The token guard still runs.

---

## 3. Build order

Strictly bottom-up, and each step ends with something checkable. Nothing is built on
an unverified layer.

### Step 1 — Schema, and the migration that fills it
Write `schema.sql`. Write a one-off Node script that reads the current
`catalog.js` and `content.js` and emits `seed.sql`: 10 packages, their dates,
inclusions, hotels, 8 FAQs, 10 gallery items, 3 policies, all settings.
Then: does the database contain everything the site currently hardcodes?
**Check: row counts and a spot price match against the live site.**

### Step 2 — Data layer
`app/data/*.php`: functions that return arrays. Nothing else.
**Check: PHP unit tests against SQLite, reusing the harness I already have working.**

### Step 3 — Pricing and the seat claim
Port `priceOf()` and `quote()` to PHP. Move the atomic claim into
`data/packages.php`. **This is the highest-risk logic in the system**, so it's
tested before any page is built:
- price parity: PHP prices must equal JS prices for all 10 packages × 5 party sizes
- oversell: concurrent claims never exceed `seats_left`
- holds expire and return seats

### Step 4 — Templates, page by page
Take each page: render it in PHP, screenshot it with the existing `preview/shot.mjs`,
diff against the current build, fix until identical. Order: home → packages → package
detail → booking → info pages → desktop shell.
**Check: pixel comparison per route, and the motion guards still pass (32/32 routes animate).**

### Step 5 — Routing and server rendering
One front controller. Clean URLs. Per-page meta and Open Graph, `sitemap.xml`,
`robots.txt`. **Check: `curl` a package URL and confirm the price, dates and copy are
in the HTML — the thing that's currently missing.**

### Step 6 — Booking flow end to end
Seat hold → party → price → submit → reference number → row in `enquiries`.
**Check: submit twice, confirm idempotency; submit for a full departure, confirm refusal.**

### Step 7 — Admin
Installer → login → dashboard → packages → departures → enquiries inbox.
Then content: pages, FAQs, gallery, settings. Then media: upload, GD resize, alt text.
**Check: every screen driven by a scripted browser, not by hand.**

### Step 8 — Portability
Configurable base path (fixes the `/assets/…` subfolder bug found in §4 of plan v2),
`/health`, installer hardening, backup script, buyer documentation.
**Check: install into a *subfolder* on a local PHP server and confirm nothing 404s.**

### Step 9 — Real host
Deploy to cPanel. Run `/health`. Fix what reality reveals. This is where MySQL
strictness, upload caps and `mail()` get settled — and it cannot be skipped.

### Step 10 — Showroom demo
Same PHP files in WebAssembly + SQLite, seeded, static-hostable, lazy-loaded.
**Check: open it on a phone, complete a booking, watch seats decrement.**

---

## 4. The migration trick that keeps the design honest

For step 4 there is a specific technique worth naming, because it's the difference
between "looks similar" and "identical".

For each route:

1. Screenshot the **current** site at 3 widths (390, 768, 1440).
2. Render the same route in **PHP**, screenshot the same 3 widths.
3. Diff the images and the DOM structure.
4. Fix, repeat.

The existing `preview/` harness already does capture and comparison, so this is
reusing proven tooling rather than inventing it. And critically — **I look at the
screenshots**, because computed-style assertions have lied to me before in this
project.

The rule: **the design does not change during this migration.** If a page looks
different, that's a bug in my PHP, not a design decision. Any actual design change
is a separate, deliberate commit.

---

## 5. What "done" means, testably

Acceptance criteria for the finished product, each one demonstrable in front of a
buyer:

| # | Criterion | How it's proven |
|---|---|---|
| 1 | Home page renders with content in the HTML | `curl` shows package names and prices |
| 2 | Every route looks identical to the approved design | screenshot diff, 3 widths |
| 3 | Motion still works everywhere | `check:coverage` 32/32 routes animate |
| 4 | Design tokens still enforced | `tokencheck` passes, no literals in views |
| 5 | Prices match the old site exactly | automated parity test, 10 packages |
| 6 | Cannot oversell under concurrency | concurrent claim test |
| 7 | A family can book and get a reference | scripted end-to-end run |
| 8 | Enquiry appears in the admin inbox | scripted admin check |
| 9 | Admin can add a package and it appears on the site | scripted, no deploy |
| 10 | Admin can upload a photo and use it | scripted upload + resize |
| 11 | Homepage wording editable without code | scripted edit + reload |
| 12 | Installs on a real cPanel host | `/health` screenshot, subfolder test |
| 13 | Showroom demo works with no hosting | open folder, book on a phone |

---

## 6. Working rhythm

This codebase has been built on a loop that works: **make a change → render it →
look at it → fix it.** That continues, with one addition — a test where the thing
being checked can be checked automatically (prices, concurrency, SQL) rather than by
eye.

Practically:

- **Small commits, one concern each.** The repo's history shows this has kept the
  design from regressing.
- **Guards run on everything**: `tokencheck`, `npm test`, motion, coverage. If a
  guard fails, that commit doesn't land.
- **Every phase ends with a screenshot or a passing test**, never with "it should
  work".
- **UI verified in real Chromium at three widths**, plus reduced-motion.

---

## 7. Keeping it clean as it grows

Three mechanical checks, because conventions decay:

1. **Grep guard in the test suite**: fails if `SELECT|INSERT|UPDATE|DELETE` appears
   in `views/` or `admin/` outside `app/data/`.
2. **Token guard** (existing): fails on design literals outside `theme.css`.
3. **Parity tests**: PHP vs the recorded JS output for prices; re-run on every change.

None of these are aspirational — they're cheap greps and asserts that stop the
specific mistakes this codebase has already made once each.

---

## 8. Risks, ranked, with the mitigation

| Risk | Severity | Mitigation |
|---|---|---|
| **MySQL behaves differently from SQLite** | High | Strict SQL subset; test on real MySQL at step 9; `/health` reports it |
| **Design drifts during the PHP port** | High | Screenshot diff per route; design frozen during migration |
| **Subfolder install breaks asset paths** | High | Configurable base; tested at step 8 before any buyer sees it |
| **Seat claim has a race** | High | Tested at step 3, before UI exists to hide it |
| **Cheap host lacks an extension** | Medium | Installer checks upfront; GD not Imagick; clear failure message |
| **2 MB upload cap rejects photos** | Medium | Client resize + server re-check |
| **`mail()` silently fails** | Medium | SMTP + WhatsApp fallback + inbox always shows the enquiry |
| **Scope creep into e-commerce** | Medium | Not a shop — no payments, no cart. Requests and holds only. |
| **The port takes longer than estimated** | Medium | Phase 1–2 first: content in the database and pages in the HTML is a shippable milestone on its own |

---

## What I'd start on

**Step 1 + 2 + 3**: schema, migration of the real catalogue, data layer, and the
pricing/seat-claim tests. No markup yet, nothing visual — but at the end of it the
hard part is proven, the content lives in a database, and every later page is
assembly rather than invention.

That's a few days, and it's the part where being wrong is cheap.
