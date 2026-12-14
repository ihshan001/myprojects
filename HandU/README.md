# Nur Al-Haram · Hajj & Umrah

A Hajj and Umrah site built with HTML, Tailwind CSS v4, JavaScript modules, `lit-html` templates and Lucide icons. There are **two layouts**. A phone renders a fixed portrait app stage that follows the 24 reference images in this directory screen for screen; from 960 px in landscape the same routes open as a desktop website with a top bar, wide hero, filter rail and dark footer. The splash, menu, Madinah and thank-you moments stay portrait stages everywhere, so they read as the same app on a desktop. Vite bundles the site and local fonts. Express serves both the site and its request endpoint. The 24 WebPs are design references, not screenshots used as UI. The imagery under `public/images` is illustrative, generated for this site.

## Layout

`src/main.js` picks the tree for each route: `isWide()` in `src/site/routes.js` is true only when the window is at least 960 px wide **and** landscape **and** the route has a desktop page. `#app` gets the `desk` class for those routes and the window scrolls the document; every other route keeps the portrait stage, where `#app` is a centred rounded frame and only `.screen-scroll` scrolls.

| Module | Contents |
| --- | --- |
| `src/pages/` | The phone stage: `home.js` (splash and the next-departure home), `packages.js` (catalogue, detail, search, saved, departures, share dialog), `booking.js` (the wizard), `info.js` (about, why us, gallery and lightbox, FAQs, contact, policies, Madinah, thank-you and receipts) and `design.js`. |
| `src/layout.js` | Stage chrome: the title bar with back, the fixed action bar, the dark menu and the not-found screen. |
| `src/site/` | The desktop tree: `shell.js` (sticky top bar, four-column dark footer, splash and menu), `home.js`, `catalog.js`, `content.js`, `booking.js`, and `routes.js` with the route split. |
| `src/styles/` | `system.css` shares tokens and components; `layout.css`, `home.css`, `packages.css`, `booking.css` and `info.css` are the portrait stage; `site.css` is the desktop site and is wrapped in `@media (min-width: 960px) and (orientation: landscape)` under `#app.desk`, so it can never leak into the phone stage. |

Long blocks fade and rise in as they enter the viewport (`animate` in `src/motion.js`): the desktop pages reveal against the window, the stage reveals against its own scroll container, and both stop under `prefers-reduced-motion`. The countdown, request submissions and every interaction run through the same code paths in both layouts.

Every navigation opens at the top of the page, including package, filter and menu choices; the back button returns to where you were, in the stage's own scroll position on a phone.

## Screens

| Screen | Route | Notes |
| --- | --- | --- |
| 01 Splash | `/` | Starry Kaaba hero, brand and **Explore Packages**. Portrait stage at every width. |
| 02 Home | `/home` | Phone: white bar with the menu, mark and call button over the Kaaba photo, the red **Next Umrah Departure** card with countdown and **View Package**, four shortcut tiles and the **Why Travel With Us?** list, which continues into the landing sections (who we are, packages, how it works, gallery, testimonials, FAQs, closing call). Desktop: wide hero with the headline and trust badges, overlapping search card, four-pillar strip, countdown band, featured cards, why-travel split with the arched photo and Qur'an 2:196, dark steps, testimonials, FAQs and the CTA. |
| 03 Packages | `/packages?type=Umrah\|Hajj\|Groups` | Filter pills and horizontal package cards. Groups lists scheduled departures per package. |
| 04 Details | `/package/:id?date=YYYY-MM-DD` | Photo, price, facts, tabs, departures and **Book Now**. |
| 05 Dates | `/book/:id/dates?date=…` | Calendar, availability legend and selected date. |
| 06 Travelers | `/book/:id/travelers` | Adults, children and infants, standard/deluxe/premium options and estimate. |
| 07 Method | `/book/:id/method` | WhatsApp (recommended) or website booking. |
| 08 WhatsApp | `/book/:id/whatsapp` | Prefilled hand-off with **Open WhatsApp** and cancel. |
| 09 Details form | `/book/:id/details` | Contact fields and compact traveler counts. |
| 10 Preferences | `/book/:id/extras` | Room, requests, payment preference and consent. |
| 11 Review | `/book/:id/review` | Trip summary, total, expandable breakdown, confirm buttons. |
| 12 Success | `/booking-success` | Reference and next actions. Falls back to `/thank-you` when there is no current booking receipt. |
| 13 Menu | `/menu` | Dark portrait panel with the links, WhatsApp bar and call button, opened from the menu button on the phone and the burger on the desktop. Choosing a link replaces the menu in history, so Back returns to the earlier screen. |
| 14 Search | `/search?type=…` | Same filters as the catalogue, with its own result list. |
| 15–22 | `/why-us`, `/gallery`, `/about`, `/departures`, `/faqs`, `/contact`, `/terms`, `/privacy` | Information screens. The gallery has Makkah, Madinah and group filters plus a lightbox. |
| 23–24 | `/madinah` (from the gallery) and `/thank-you` | Madinah splash and the closing thank you for custom and contact requests. |

`/saved`, `/customize`, `/message` and `/design` are also routed. The 05–11 booking steps keep the draft in memory; deep links to a later step restart at the first unfinished step. Personal information is never persisted.

## Run

Use Node.js 22.12 or newer. From the repository root:

```sh
cd HandU
npm ci
npm run dev
```

Open the running site on port `5173` (or set `PORT`). Use `npm test` for the catalog and request tests. For the bundled site, run `npm run build`, then `npm start`. Use the Node server, not a file URL or a static-only host: it serves deep links and `POST /api/requests`.

## Change the design once

Visit **`/design`** in the running site for a component preview. It imports the live components used by the public pages.

- **`src/styles/system.css`** — global theme, type, spacing, buttons, cards, badges, form fields, accordion and tab variants. The `@theme` block also exposes the colors and fonts to Tailwind utilities.
- **`src/ui.js`** — reusable HTML constructors. Change the structure of a component here instead of copying markup to every page.
- **`src/pages/`** — the phone screens; `packages.js` holds the card used across the stage. **`src/site/`** — the desktop screens; `shell.js` holds the top bar, footer and the full-screen moments.
- **`src/styles/site.css`** — the desktop layout, from the top bar to the footer. **`src/styles/{layout,home,packages,booking,info}.css`** — the stage layout. **`src/motion.js`** — scroll reveals and the splash zoom.

Each button gets `.btn`, one numbered variant and a size (`.btn-sm`, `.btn-md`, `.btn-lg`). Change `--button-radius` or `.btn` to update all standard buttons. Change `.btn-2` to update **only** navy buttons, including links styled as buttons.

| Variant | Role |
| --- | --- |
| `.btn-1` | Gold primary action |
| `.btn-2` | Navy secondary action |
| `.btn-3` | Outline, on light surfaces |
| `.btn-4` | Glass outline, on photography |
| `.btn-5` | WhatsApp |
| `.btn-6` | Text action |
| `.btn-7` | Blue website-booking action (also `tile-5`) |

```js
import { button } from './ui.js'

button('View Package', { variant: 2, href: '/package/classic-umrah', after: 'ArrowRight' })
button('Continue', { variant: 1, type: 'submit', block: true })
```

Icon buttons (`.icon-btn-1` to `-4`), panels (`.surface-1` to `-3`), badges, icon tiles (`.tile-1` to `-5`) and selectors follow the same pattern: a shared base plus a variant. The stage `#app` is a size container, so stage CSS uses `cqw`/`cqh` units; the desktop `#app.desk` is an inline-size container and its layout uses viewport media queries. The same form controls, contact rules, pricing logic and trip data are used in both layouts.

## Content & routes

- **`src/catalog.js`** — company contact information, package data, service levels, optional upgrades, SAR rates, room and payment choices. Umrah dates are `[day of month, seats]`; Hajj dates are `[days before season, seats]`. The sample calendar uses Saudi time, a five-day lead time and illustrative seasonal windows.
- **`src/content.js`** — FAQ answers, benefits, gallery and legal copy.
- **`src/main.js`** — keyed screen router that chooses the phone stage or the desktop tree per route, dialogs, focus, scroll to the top on every navigation and restore on Back. **`src/state.js`** — `go`, `back`, `updateUrl`, favorites, notices, contact links, submission and receipt.
- Saved package IDs stay in browser local storage. A booking draft stays in memory while navigating the steps; refreshing the page clears personal information and restarts the flow. The latest booking reference is kept for the current browser session so `/booking-success` survives a reload.

## The phone stage

Below 960 px, or in portrait, the stage fills the window (`--frame-width: 100vw`, `--frame-height: 100dvh`). From 600 px up it becomes the centred rounded frame from the references, capped at `462 px` wide and `100dvh - 32px` tall. `#app` is a size container, so the stage type scales with `cqw`/`cqh` tokens in `src/styles/system.css` and stays legible from a small phone to the framed view. `src/styles/site.css` never applies there; add phone changes to the stage sheets, and desktop changes to `site.css` under its media query.

## The same design on a desktop

The PHP product ships the phone design and one wide-screen layer:
`src/styles/desktop.css`, imported last and wrapped in
`@media (min-width: 960px) and (orientation: landscape)`. Nothing in it restyles
a component — the colours, type, radii and spacing scale are the phone sheets'.

It exists because the stage is measured in artboard units: `--u` is one pixel of
the 352-wide reference, calculated from the stage width. At 462 px that is right.
Widen the frame to a desktop and the same multiplication makes the page four
times too big — a 750 px hero and 114 px shortcut icons. The wide layer therefore

- widens the frame to 1120 px but holds `--u` near its phone value, and restates
  the handful of home-page sizes in pixels for a desktop type scale;
- spends the extra width on arrangement: card grids instead of drifting
  carousels, the photograph beside the about copy, the WhatsApp card beside the
  other ways to contact the office, the next group beside the reasons for
  travelling in one, one reading measure on the policy pages and the forms;
- turns the pieces that were pinned to the window (the home bar, the chat
  button, the toast) into children pinned to the frame, and gives the menu the
  `.screen` wrapper the stage's flex column needs.

The phone screenshots are unchanged by any of it: every rule is inside the wide
query. When adding a screen, build it for the stage first; only add wide rules
where a full-width phone layout reads badly across 1120 px.

Every route as it renders at 1440×900 is in `docs/desktop/` — one WebP per
screen, taken from the PHP templates with the built stylesheet.

## Photographs

Every image the office adds, and every image already in this repository, is
WebP. The admin converts anything it is given — JPEG, PNG, GIF, BMP, a phone
photo with the rotation flag set — into two WebP files: one full width (1600 px,
quality 82) and one small one (600 px) for cards and thumbnails. A 4 MB phone
photo lands at roughly 200 kB. The conversion lives in
`site/app/support/Photo.php` and needs PHP's `gd` extension with WebP support;
on a host without it the upload still succeeds and the original is kept, with a
plain note on screen saying so.

## Where a booking goes

A web request is never a confirmed booking. The server validates the party,
the date and the options, re-prices it, writes one row to `enquiries` with
status `new` — which the office sees as **Pending**, "we'll get back to you" —
and only then tries to tell somebody. The customer is shown their reference with
a copy button and told to screenshot the page.

Telling the office is a queue, not a single mail call. On every booking the site
writes one row per channel to the `alerts` table and attempts each in turn:

| Channel | What it does | Set up in |
|---|---|---|
| `sms` | Texts the number within seconds. Works on any phone, no app. | Settings → How bookings reach you |
| `whatsapp` | Left queued for a worker with the Meta token. | same |
| `email` | `mail()` to the office address — the backstop that always works. | same |

A failed channel stays in the queue with the reason, and the dashboard shows it,
so a dead gateway can never cost the office a booking. Point a cron job at
`/cron-alerts?key=<cron_key>` every five minutes and the queue retries each row by
its own channel. `site/tests/alerts.php` covers the whole path.

**Which channel to buy first.** For an office of a few people, a text message is
the right first choice: it needs no app, no smartphone, and no staff member
watching a screen. Dialog and Mobitel both sell a simple HTTPS send API to Sri
Lankan businesses at a few rupees a message; Twilio works too, and is already
supported by name. WhatsApp is the better *second* channel if staff already live
in WhatsApp, but the Cloud API needs a Meta business account and a verified
number, which is a fortnight of paperwork. The email backstop means bookings
reach the office from day one, before either is wired up.

## Running the PHP product

The shippable product is the PHP one, in `site/`. It needs PHP 8.2+, one MySQL
database and a cPanel-style host; there is no build step on the server.

**Locally, without a web server:** `node tools/php-dev-server.cjs` serves
`site/public` on <http://localhost:8080> through php-wasm, seeds the demo
database from `site/database/`, and prints a demo login for the back office. What
you click is the real front controller, not a mock. Edits made there are written
back to `site/storage/demo.sqlite`, so they survive a restart; `--fresh` rebuilds
the demo. Photographs uploaded in the back office are copied to
`site/public/uploads/`.

**On the host:** upload `site/`, point the domain at `site/public`, then open
`/install` and give it the database details. The installer writes
`site/config.local.php`, creates the tables, seeds the content and asks for the
first admin account. It refuses to run twice.

**Back office** at `/admin`: dashboard, packages and their departures, enquiries
(exportable as CSV), every piece of copy on the public site, settings, photos,
staff accounts and an activity log. Nothing a visitor reads is hard-coded — if
it appears on the site, it is a row the office can edit.

**Tests:** `./tools/test-all.sh` runs the pricing, booking, route, admin and
install suites plus the template guards. They run against SQLite through
`tools/php-run.cjs`, because that is the driver this sandbox has; MySQL is the
deployment target and `site/tests/install.php --sqlite` covers the installer's
SQL translation.

## Requests & going live

The website accepts **requests**, not immediate reservations. The server validates traveler counts, dates and selected options, recalculates the total and writes one private JSON file per request to `~/.local/share/handu/requests` by default. A successful write returns a reference such as `NAH-1A2B3C4D`. No public endpoint lists or reads these files. Set `HANDU_DATA_DIR` to a private, writable, persistent directory outside the site when deploying. Preview storage is temporary; use test data only.

WhatsApp opens a prefilled message for the traveler to review and send. A payment-link preference is recorded for staff follow-up; no card is collected and no payment, email, visa, seat reservation or WhatsApp message is automatically issued.

Before public use, replace the **sample** business contacts, schedules, prices, capacity, images and policies with approved details. Connect the request records to the team's fulfillment workflow and live inventory as needed. Configure persistent storage, access controls, retention, HTTPS and abuse protection on the deployment host.
