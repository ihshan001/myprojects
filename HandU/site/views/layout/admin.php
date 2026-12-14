<?php
/**
 * The admin shell. Uses the same design tokens as the public site so it feels
 * like the same product, but a plain document layout — this is a tool, not a
 * phone screen.
 *
 * @var string $content
 * @var array|null $user
 * @var string $pageTitle
 * @var array|null $flash
 */
// The sidebar is grouped the way somebody thinks about the work, not the way
// the tables happen to be laid out. An ungrouped list of eleven links is a
// database with icons; "Answer people / The work / What the site says" reads
// like a tool. Each entry is [label, href, icon, ability] — a person only sees
// the sections their role allows, and the controller refuses the action anyway
// if they type the URL, so hiding a link is courtesy, not security.
$navGroups = [
  'Answer people' => [
    ['Today', 'admin', 'House', 'dashboard.view'],
    ['Bookings', 'admin/enquiries?kind=booking', 'Mail', 'bookings.view'],
    ['Messages', 'admin/enquiries?kind=contact', 'CircleHelp', 'bookings.view'],
  ],
  'The work' => [
    ['Packages', 'admin/packages', 'Store', 'packages.view'],
    ['Departures', 'admin/departures', 'CalendarDays', 'packages.view'],
    ['Journey types', 'admin/journeys', 'Compass', 'packages.view'],
  ],
  'What the site says' => [
    ['Website words', 'admin/content', 'PencilLine', 'content.view'],
    ['Photos', 'admin/media', 'Images', 'content.view'],
    ['Menu', 'admin/menu', 'Menu', 'dashboard.view'],
  ],
  'The office' => [
    ['Settings', 'admin/settings', 'Settings', 'settings.edit'],
    ['Staff', 'admin/users', 'Users', 'users.edit'],
    ['Activity', 'admin/audit', 'ClipboardList', 'users.edit'],
  ],
];
// The flat list the dock and the command palette still want.
$nav = [];
foreach ($navGroups as $groupItems) {
    foreach ($groupItems as $entry) { $nav[] = $entry; }
}
$role = (string)($user['role'] ?? 'owner');
// The controller names the screen it just rendered. Falling back to the request
// path keeps old callers working, but a rendered screen should not depend on
// how the server was asked for it — that is what made the back link disappear
// under a test harness and appear in a browser.
$current = trim((string)($adminPath ?? App\Support\SiteRoutes::path()), '/');

// Where "back" goes, worked out from the address rather than remembered between
// pages: a server-side app cannot trust history, and a link that lies is worse
// than no link. Each entry is the parent of the screens beneath it.
$parents = [
  'admin/enquiry/'      => ['Bookings', 'admin/enquiries?kind=booking'],
  'admin/booking/new'   => ['Bookings', 'admin/enquiries?kind=booking'],
  'admin/package/'      => ['Packages', 'admin/packages'],
  'admin/departures/'   => ['Departures', 'admin/departures'],
  'admin/departure/'    => ['Departures', 'admin/departures'],
  'admin/content/'      => ['Website words', 'admin/content'],
];
$backTo = null;
foreach ($parents as $prefix => [$backLabel, $backHref]) {
    // A screen is only "below" a section if something comes after the prefix —
    // otherwise the section's own list page would offer to go back to itself.
    if (str_starts_with($current, $prefix) && strlen($current) > strlen($prefix) - 1) {
        $backTo = [$backLabel, $backHref];
        break;
    }
}
// A top-level screen is not "back" material, but books/packages read better
// when every screen below them can be left the same way.
$isHome = $current === 'admin' || $current === '';

// The inbox tabs share one route, so comparing the full href to the current
// path never works: the query string is not part of $current. Match its filter
// explicitly, and treat the dashboard as an exact path so it is not marked as
// current on every admin page just because all of them start with "admin".
$inboxKind = (string)($inboxKind ?? '');
$isNavCurrent = static function (string $href) use ($current, $inboxKind, $isHome): bool {
    [$navPath, $query] = array_pad(explode('?', $href, 2), 2, '');
    $params = [];
    parse_str($query, $params);

    if ($navPath === 'admin') {
        return $isHome;
    }
    if ($navPath === 'admin/enquiries') {
        return $current === $navPath
            && ($params['kind'] ?? '') !== ''
            && (string)$params['kind'] === $inboxKind;
    }

    $navPath = rtrim($navPath, '/');
    return $current === $navPath || str_starts_with($current, $navPath . '/');
};

// Five things fit a phone dock. Anything beyond that is still one tap away in
// the launcher, so the strip stays legible instead of becoming a scroll rail.
$dock = [
  ['admin', 'Home', 'House', 'dashboard.view'],
  ['admin/enquiries?kind=booking', 'Bookings', 'Mail', 'bookings.view'],
  ['admin/enquiries?kind=contact', 'Messages', 'CircleHelp', 'bookings.view'],
  ['admin/packages', 'Packages', 'Store', 'packages.view'],
  ['admin/menu', 'More', 'Menu', 'dashboard.view'],
];
$here = $pageTitle ?? 'Admin';
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($pageTitle ?? 'Admin') ?> — <?= e(setting('company_name', 'Admin')) ?></title>
<meta name="robots" content="noindex, nofollow">
<link rel="icon" href="<?= e(url('emblem.svg')) ?>" type="image/svg+xml">
<link rel="stylesheet" href="<?= e(url('assets/site.css')) ?>">
<script src="<?= e(url('assets/admin-ui.js')) ?>" defer></script>
<style>
  /* Admin chrome. Layout only — colours come from the theme tokens, so a
     rebrand restyles this screen too. */
  /* ---------------------------------------------------------------- shell
     The back office is built like a small operating system: a launcher for the
     things you can open, a window for the one you are in, and a way back on
     every screen. The reason is not decoration — a person running this alone
     needs to know where they are and how to leave, in one glance, on a phone
     held in one hand. */
  /* One number for the header's height, so nothing else has to guess it. The
     sticky sidebar sits under it; the dock's shadow clears it. */
  body.admin { --top-h: 58px; display: block; overflow: auto; min-height: 100vh;
    background: var(--surface-2, #f4f1ea); color: var(--ink, #1c1917);
    -webkit-tap-highlight-color: transparent; }
  .a-shell { width: 100%; min-height: 100vh; }
  .a-emblem-link { display: contents; }

  /* The dock. Fixed to the bottom on a phone — where a thumb already is — and
     gone on a desktop, where the sidebar does the same job without covering
     anything. */
  @media (pointer: coarse) {
    /* A finger is not a mouse. 44px is the smallest comfortable target, and the
       small variants are the ones people actually press on a phone. */
    .a-btn, .a-btn.small { min-height: 44px; }
    .a-seg a { min-height: 44px; display: inline-flex; align-items: center; }
    .a-input, .a-select, .a-textarea { min-height: 44px; font-size: 16px; }
    .a-iconbtn { width: 44px; height: 44px; }
    .a-backbtn { min-height: 44px; }
    .a-nav a { min-height: 44px; }
  }
  .a-dock { position: fixed; left: 0; right: 0; bottom: 0; z-index: 45;
    display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 2px;
    padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
    background: rgba(255,255,255,.94); backdrop-filter: blur(12px);
    border-top: 1px solid rgba(0,0,0,.1); box-shadow: 0 -4px 18px rgba(0,0,0,.06); }
  .a-dock a { display: grid; justify-items: center; gap: 3px; padding: 7px 2px 6px; border-radius: 12px;
    color: #6b7280; text-decoration: none; font-size: 10.5px; font-weight: 600; letter-spacing: .01em;
    min-width: 0; }
  .a-dockicon { position: relative; display: grid; place-items: center; }
  .a-dot { position: absolute; top: -4px; right: -8px; min-width: 16px; height: 16px; padding: 0 4px;
    border-radius: 99px; background: #b91c1c; color: #fff; font-size: 10px; font-style: normal;
    font-weight: 700; line-height: 16px; text-align: center; }
  .a-dock a span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .a-dock a[aria-current="page"] { color: var(--accent-text, #92650f); background: var(--surface-tint, #fbf3e3); }
  .a-dock a:active { transform: scale(.96); }
  @media (min-width: 900px) { .a-dock { display: none; } }

  /* The top bar: the same command strip on every screen. On a phone it is the
     whole navigation; on a desktop it sits above the sidebar. */
  .a-top { position: sticky; top: 0; z-index: 40; display: flex; align-items: center; gap: 10px;
    min-height: var(--top-h); box-sizing: border-box;
    padding: 10px clamp(12px, 2.4vw, 26px) 10px calc(clamp(12px, 2.4vw, 26px) + env(safe-area-inset-left));
    background: var(--surface-dark, #10241e); color: #fff;
    box-shadow: 0 2px 14px rgba(0,0,0,.14); }
  .a-top .a-emblem { width: 30px; height: 30px; flex: 0 0 auto; }
  .a-top .a-titlebar { min-width: 0; display: grid; line-height: 1.15; }
  .a-top .a-appname { font-size: 14px; font-weight: 650; letter-spacing: -.01em;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .a-top .a-appwhere { font-size: 11.5px; color: rgba(255,255,255,.62); text-transform: uppercase;
    letter-spacing: .08em; }
  .a-topright { margin-left: auto; display: flex; align-items: center; gap: 6px; }
  .a-iconbtn { display: inline-grid; place-items: center; width: 38px; height: 38px; border-radius: 10px;
    border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.07); color: #fff;
    cursor: pointer; text-decoration: none; padding: 0; }
  .a-iconbtn:hover { background: rgba(255,255,255,.15); }
  .a-iconbtn:focus-visible { outline: 2px solid var(--accent, #bc841a); outline-offset: 2px; }

  /* A back affordance that looks like one. Only drawn where there is a "back". */
  .a-backbtn { display: none; align-items: center; gap: 5px; padding: 8px 12px 8px 9px; border-radius: 10px;
    font: inherit; font-size: 13px; font-weight: 600; text-decoration: none;
    color: #fff; border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.07); cursor: pointer; }
  .a-backbtn:hover { background: rgba(255,255,255,.15); }
  body.has-back .a-backbtn { display: inline-flex; }

  @media (min-width: 900px) {
    .a-shell { display: grid; grid-template-columns: 236px minmax(0, 1fr); }
    .a-top { grid-column: 1 / -1; }
  }

  /* The sidebar is the dock: what you can open. */
  .a-side { background: var(--surface-dark, #10241e); color: #fff; padding: 6px 0 20px; display: none; }
  @media (min-width: 900px) {
    /* The header is grid row 1, so the sidebar already begins below it: adding
       a top margin here would push it a full header-height too low and make it
       overflow the screen. It only needs to stick *under* the header. */
    .a-side { display: block; position: sticky; top: var(--top-h); height: calc(100vh - var(--top-h));
      align-self: start; grid-column: 1; grid-row: 2; overflow-y: auto; }
  }
  .a-brand { display: none; }
  .a-nav a { display: flex; align-items: center; gap: 11px; padding: 11px 18px; color: rgba(255,255,255,.76);
             text-decoration: none; font-size: 14px; border-left: 3px solid transparent; }
  .a-nav a:hover { background: rgba(255,255,255,.07); color: #fff; }
  .a-nav a[aria-current="page"] { background: rgba(255,255,255,.11); color: #fff; border-left-color: var(--accent, #bc841a); }
  .a-nav .ui-icon { opacity: .85; flex: 0 0 auto; }
  .a-count { margin-left: auto; min-width: 20px; padding: 1px 6px; border-radius: 99px;
    background: var(--accent, #bc841a); color: #10241e; font-size: 11px; font-weight: 700; text-align: center; }
  .a-who-bar { padding: 12px 18px; border-top: 1px solid rgba(255,255,255,.1); margin-top: 10px; }

  /* The main column sits beside the dock, never under it: the bottom padding
     leaves room for the dock and the phone's own home indicator. */
  .a-main { padding: 18px clamp(12px, 2.6vw, 34px) calc(104px + env(safe-area-inset-bottom));
    width: 100%; max-width: 1180px; min-width: 0; }
  @media (min-width: 900px) {
    .a-main { grid-column: 2; grid-row: 2; padding-top: 26px; padding-bottom: 60px; }
  }
  .a-head { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; margin-bottom: 20px; }
  .a-head h1 { font-size: clamp(21px, 3vw, 25px); font-weight: 650; margin: 0; letter-spacing: -.015em; }
  .a-flash { padding: 12px 16px; border-radius: 10px; margin-bottom: 18px; font-size: 14px;
             background: #e7f5ec; color: #14532d; border: 1px solid #b9e3c8; }
  .a-flash.is-error { background: #fdeaea; color: #7f1d1d; border-color: #f3c4c4; }
  .a-flash.is-ok { background: #eaf6ee; color: #14532d; border-color: #c7e6d2; }
  .a-card { background: #fff; border: 1px solid rgba(0,0,0,.08); border-radius: 14px; padding: 18px 20px; margin-bottom: 18px; }
  .a-card h2 { font-size: 16px; font-weight: 650; margin: 0 0 14px; }
  .a-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; margin-bottom: 20px; }
  .a-stat { background: #fff; border: 1px solid rgba(0,0,0,.08); border-radius: 14px; padding: 16px 18px; }
  .a-stat b { display: block; font-size: 26px; font-weight: 650; line-height: 1.1; }
  .a-stat span { font-size: 12.5px; color: #6b7280; }
  .a-table { width: 100%; border-collapse: collapse; font-size: 14px; }
  .a-table th { text-align: left; font-size: 11.5px; letter-spacing: .07em; text-transform: uppercase;
                color: #6b7280; padding: 8px 10px; border-bottom: 1px solid rgba(0,0,0,.1); font-weight: 600; }
  .a-table td { padding: 10px; border-bottom: 1px solid rgba(0,0,0,.06); vertical-align: top; }
  .a-table tr:last-child td { border-bottom: 0; }
  .a-table a { color: #0c6b4f; }
  .a-label { display: block; font-size: 12.5px; font-weight: 600; color: #374151; margin: 0 0 5px; }
  .a-input, .a-textarea, .a-select {
    width: 100%; font: inherit; font-size: 14px; padding: 9px 11px; border-radius: 9px;
    border: 1px solid rgba(0,0,0,.18); background: #fff; color: #111;
  }
  .a-textarea { min-height: 90px; resize: vertical; }
  .a-field { margin-bottom: 14px; }
  .a-grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
  /* Settings: groups tile across the width, each card as tall as its contents. */
  .a-settings { grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); align-items: start; }
  .a-settings .a-card { margin-bottom: 0; }
  /* Collapsible content rows: a rule and a line of text, not a box in a box. */
  .a-row { border-top: 1px solid rgba(0,0,0,.08); }
  .a-row:first-of-type { border-top: 0; }
  .a-row > summary { display: flex; align-items: baseline; gap: 10px; padding: 14px 2px;
                     cursor: pointer; font-weight: 650; list-style: none; }
  .a-row > summary::-webkit-details-marker { display: none; }
  .a-row > summary::after { content: '+'; margin-left: auto; font-weight: 400; color: #6b7280; }
  .a-row[open] > summary::after { content: '–'; }
  .a-row > summary code { font-size: 12px; color: #6b7280; font-weight: 400; }
  .a-row > form { padding: 0 2px 18px; }
  @media (max-width: 700px) { .a-settings { grid-template-columns: 1fr; } }
  .a-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-top: 8px; }
  .a-btn { display: inline-flex; align-items: center; gap: 7px; font: inherit; font-size: 13.5px; font-weight: 600;
           padding: 9px 15px; border-radius: 9px; border: 1px solid transparent; cursor: pointer; text-decoration: none;
           background: #0c6b4f; color: #fff; }
  .a-btn:hover { filter: brightness(1.08); }
  .a-btn.ghost { background: #fff; color: #0c6b4f; border-color: rgba(12,107,79,.4); }
  .a-btn.danger { background: #b91c1c; }
  .a-btn.small { padding: 6px 11px; font-size: 12.5px; }
  .a-pill { display: inline-block; padding: 3px 9px; border-radius: 99px; font-size: 11.5px; font-weight: 650;
            background: #eee; color: #333; text-transform: capitalize; }
  .a-pill.new { background: #fef3c7; color: #92400e; }
  .a-pill.booked { background: #d1fae5; color: #065f46; }
  .a-pill.contacted { background: #dbeafe; color: #1e40af; }
  .a-pill.lost, .a-pill.expired, .a-pill.draft { background: #f3f4f6; color: #6b7280; }
  /* A toolbar of filters: wraps rather than squeezing the fields to nothing. */
  .a-toolbar { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; }
  .a-toolbar .a-field { margin: 0; flex: 1 1 180px; min-width: 0; }
  .a-toolbar .a-btn { flex: none; }
  /* Cells that hold a form: no box, so a table row doesn't hold boxes in boxes. */
  .a-inline-form { display: inline-flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .a-media-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px; }
  .a-media { border: 1px solid rgba(0,0,0,.08); border-radius: 12px; overflow: hidden; background: #fff; }
  .a-media-name { display: block; font-size: 12.5px; line-height: 1.3; margin-bottom: 4px; }
  .a-media img { width: 100%; aspect-ratio: 4/3; object-fit: cover; display: block; background: #eee; }
  .a-media div { padding: 8px 10px; font-size: 12px; }
  .a-media .a-input { width: 100%; font-size: 12px; padding: 5px 7px; min-height: 0; }
  .a-media code { font-size: 11px; color: #6b7280; word-break: break-all; }
  .a-note { font-size: 12.5px; color: #6b7280; margin: 6px 0 0; }
  .a-cardhead { margin-bottom: 14px; }
  .a-who > summary { cursor: pointer; font-size: 13px; font-weight: 600; color: var(--accent-text, #92650f); list-style: none; }
  .a-who > summary::after { content: ' ▾'; font-size: 10px; }
  .a-who ul { margin: 8px 0 0; padding: 0; list-style: none; display: grid; gap: 6px; }
  .a-who li { font-size: 12.5px; line-height: 1.4; }
  .a-who li small { display: block; color: #6b7280; }
  /* Label-and-value rows (a request's details). These are not a data table —
     they never need sideways scrolling, and on a phone they read best as the
     label above its value rather than two squeezed columns. */
  .a-facts th { width: 180px; font-weight: 600; color: #57534e; font-size: 12.5px;
    text-transform: none; letter-spacing: 0; border-bottom: 1px solid rgba(0,0,0,.06); }
  .a-facts td { vertical-align: top; }
  .a-facts tr:last-child th, .a-facts tr:last-child td { border-bottom: 0; }
  @media (max-width: 560px) {
    .a-facts, .a-facts tbody, .a-facts tr, .a-facts th, .a-facts td { display: block; width: auto; }
    .a-facts tr { margin-bottom: 10px; border: 0; padding: 0; }
    .a-facts th { padding-bottom: 1px; border-bottom: 0; }
    .a-facts td { padding-top: 0; }
  }
  /* A save bar that stays in reach on a long settings page. */
  .a-savebar { position: sticky; bottom: 0; z-index: 5; display: flex; align-items: center;
    justify-content: space-between; gap: 14px; padding: 12px 16px; margin: 0 -4px 0;
    border: 1px solid rgba(0,0,0,.1); border-radius: 12px; background: #fff;
    box-shadow: 0 -6px 18px rgba(0,0,0,.06); }
  .a-savebar span { font-size: 12.5px; color: #6b7280; }
  /* The command palette. */
  .a-spot { position: fixed; inset: 0; z-index: 90; display: grid; place-items: start center;
    padding: min(14vh, 120px) 16px 16px; background: rgba(12,20,17,.42); backdrop-filter: blur(2px); }
  .a-spot[hidden] { display: none; }
  .a-spot-box { width: min(560px, 100%); background: #fff; border-radius: 16px; padding: 12px;
    box-shadow: 0 24px 60px rgba(0,0,0,.3); }
  .a-spot-input { width: 100%; font: inherit; font-size: 16px; padding: 13px 15px; border-radius: 11px;
    border: 1px solid rgba(0,0,0,.16); background: #fbfaf8; }
  .a-spot-input:focus { outline: 2px solid var(--accent, #bc841a); outline-offset: -1px; }
  .a-spot-list { display: grid; gap: 2px; margin-top: 8px; max-height: 48vh; overflow-y: auto; }
  .a-spot-list a { display: grid; gap: 1px; padding: 10px 12px; border-radius: 10px; text-decoration: none; color: inherit; }
  .a-spot-list a[aria-selected="true"], .a-spot-list a:hover { background: var(--surface-tint, #fbf3e3); }
  .a-spot-list b { font-size: 14px; font-weight: 650; }
  .a-spot-list small { font-size: 12px; color: #6b7280; }
  @media (max-width: 560px) {
    .a-spot { padding: 10px; align-items: start; }
    .a-spot-box { border-radius: 14px; }
    .a-spot-list { max-height: 64vh; }
  }
  /* A sub-heading inside a long card: smaller than the card title, clearly a
     divider, so a long form reads in parts. */
  .a-subhead { font-size: 12px; font-weight: 700; letter-spacing: .07em; text-transform: uppercase;
    color: #6b7280; margin: 20px 0 10px; padding-top: 14px; border-top: 1px solid rgba(0,0,0,.07); }
  .a-subhead:first-of-type { margin-top: 4px; padding-top: 0; border-top: 0; }
  /* A segmented control: one row of choices, scrolling on a narrow screen
     rather than wrapping into a block of buttons. */
  .a-segwrap { overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none;
    margin: 0 0 12px; padding: 3px; background: #fff; border: 1px solid rgba(0,0,0,.08);
    border-radius: 12px; }
  .a-segwrap::-webkit-scrollbar { display: none; }
  .a-seg { display: inline-flex; gap: 2px; min-width: 100%; }
  .a-seg a { flex: 0 0 auto; padding: 9px 14px; border-radius: 9px; text-decoration: none;
    font-size: 13px; font-weight: 600; color: #57534e; white-space: nowrap; }
  .a-seg a:hover { background: #f5f3ef; color: #1c1917; }
  .a-seg a[aria-current="page"] { background: var(--surface-dark, #10241e); color: #fff; }
  .a-segn { font-style: normal; font-size: 11px; font-weight: 700; padding: 0 5px;
    border-radius: 99px; background: #fef3c7; color: #92400e; margin-left: 2px; }
  .a-seg a[aria-current="page"] .a-segn { background: rgba(255,255,255,.22); color: #fff; }
  /* A search field that takes the space it needs and no more. */
  .a-searchform { display: flex; gap: 8px; flex: 1 1 260px; min-width: 0; }
  .a-searchform .a-input { min-width: 0; flex: 1 1 auto; }
  @media (max-width: 560px) {
    .a-toolbar .a-btn, .a-searchform .a-btn { flex: 1 1 auto; justify-content: center; }
    .a-searchform { flex: 1 1 100%; }
  }
  /* The launcher: a grid of jobs, not a list of tables. */
  .a-launchgroup { font-size: 12px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase;
    color: #6b7280; margin: 26px 0 10px; }
  .a-launchgroup:first-of-type { margin-top: 18px; }
  .a-launchgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; }
  .a-launch { display: flex; align-items: center; gap: 13px; padding: 14px 15px; border-radius: 14px;
    background: #fff; border: 1px solid rgba(0,0,0,.08); text-decoration: none; color: inherit;
    box-shadow: 0 1px 2px rgba(0,0,0,.03); }
  .a-launch:hover { border-color: var(--accent, #bc841a); box-shadow: 0 4px 16px rgba(0,0,0,.07); }
  .a-launch:active { transform: scale(.985); }
  .a-launchicon { flex: 0 0 auto; display: grid; place-items: center; width: 42px; height: 42px;
    border-radius: 12px; background: var(--surface-tint, #fbf3e3); color: var(--accent-text, #92650f); }
  .a-launchtext { min-width: 0; display: grid; gap: 2px; }
  .a-launchtext b { font-size: 14.5px; font-weight: 650; }
  .a-launchtext small { font-size: 12.5px; color: #6b7280; line-height: 1.3; }
  .a-launchbadge { font-style: normal; font-size: 11px; font-weight: 700; padding: 1px 7px;
    border-radius: 99px; background: #fef3c7; color: #92400e; vertical-align: 1px; }
  .a-callto { display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 16px;
    text-decoration: none; color: #fff; background: linear-gradient(135deg, #0d5f47, #127d5c);
    box-shadow: 0 6px 22px rgba(13,95,71,.22); }
  .a-callto-n { font-size: 30px; font-weight: 700; line-height: 1; letter-spacing: -.02em; }
  .a-callto-t { display: grid; gap: 2px; min-width: 0; }
  .a-callto-t b { font-size: 14.5px; font-weight: 650; }
  .a-callto-t small { font-size: 12.5px; color: rgba(255,255,255,.78); }
  .a-callto .ui-icon { margin-left: auto; opacity: .8; }
  @media (max-width: 560px) { .a-launchgrid { grid-template-columns: 1fr; } }
  .a-todo { margin: 0; padding: 0; list-style: none; display: grid; gap: 2px; }
  .a-todo a { display: grid; gap: 1px; padding: 10px 12px; border-radius: 10px; text-decoration: none;
              border: 1px solid rgba(0,0,0,.06); background: #fbfaf8; }
  .a-todo a:hover { border-color: var(--accent, #bc841a); background: #fff; }
  .a-todo b { font-size: 13.5px; color: var(--ink, #1c1917); }
  .a-todo span { font-size: 12.5px; color: #6b7280; }
  .a-alertgrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
  .a-alertbox { padding: 12px 14px; border-radius: 11px; border: 1px solid rgba(0,0,0,.08); background: #fafaf9; }
  .a-alertlabel { display: block; font-size: 11.5px; font-weight: 650; letter-spacing: .05em; text-transform: uppercase; color: #6b7280; }
  .a-alertbox b { display: block; margin-top: 3px; font-size: 14px; }
  .a-alertok { color: #0f766e; }
  .a-alertbad { color: #b45309; }
  .a-alertbox .a-note { margin-top: 4px; }
  .a-cardhead h2 { margin-bottom: 2px; }
  .a-check { display: flex; gap: 9px; align-items: center; font-size: 14px; margin: 10px 0; cursor: pointer; }
  /* The inbox: one row per person. Reads like a list of people, not a grid of
     columns, and each row carries the two things the office does about it. */
  .a-list { display: grid; gap: 8px; }
  .a-item { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between;
    padding: 13px 15px; border-radius: 13px; border: 1px solid rgba(0,0,0,.08); background: #fff; }
  .a-item.is-pending { border-left: 3px solid var(--accent, #bc841a); }
  .a-item.is-urgent { border-left-color: #b91c1c; background: #fffafa; }
  .a-item-main { min-width: 0; flex: 1 1 240px; display: grid; gap: 3px; }
  .a-item-who { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .a-item-name { font-size: 15px; font-weight: 650; text-decoration: none; color: inherit; }
  .a-item-name:hover { text-decoration: underline; }
  .a-item-clock { font-size: 11.5px; font-weight: 600; color: #6b7280; }
  .a-item-clock.is-urgent { color: #b91c1c; }
  .a-item-what { margin: 0; font-size: 13px; color: #44403c; }
  .a-item-meta { margin: 0; font-size: 11.5px; color: #9ca3af; font-variant-numeric: tabular-nums; }
  .a-item-note { display: block; color: #78716c; font-style: italic; margin-top: 2px; }
  .a-item-do { display: flex; gap: 6px; align-items: center; flex: 0 0 auto; }
  .a-iconbtn-dark { border-color: rgba(0,0,0,.14); background: #f7f5f1; color: #292524; width: 38px; height: 38px; }
  .a-iconbtn-dark:hover { background: #eeeae4; }
  .a-empty { padding: 26px 20px; text-align: center; border: 1px dashed rgba(0,0,0,.16); border-radius: 13px; }
  .a-empty b { font-size: 15px; }
  .a-empty .a-note { max-width: 46ch; margin: 6px auto 0; }
  @media (max-width: 560px) {
    .a-item-do { width: 100%; justify-content: flex-end; }
    .a-item-do .a-btn { flex: 1 1 auto; justify-content: center; }
  }
  /* Three tiles instead of six numbers: each one is a decision, and the one
     that needs a person is the only one that raises its voice. */
  .a-today { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; margin-bottom: 18px; }
  .a-tile { display: grid; gap: 2px; padding: 16px 18px; border-radius: 16px; text-decoration: none;
    color: inherit; background: #fff; border: 1px solid rgba(0,0,0,.08); position: relative; }
  .a-tile:hover { border-color: var(--accent, #bc841a); }
  .a-tile-label { font-size: 12px; font-weight: 650; letter-spacing: .04em; text-transform: uppercase; color: #6b7280; }
  .a-tile-num { font-size: 32px; font-weight: 700; line-height: 1.05; letter-spacing: -.02em; }
  .a-tile-foot { font-size: 12.5px; color: #6b7280; }
  .a-tile.needs-you { background: linear-gradient(135deg, #0d5f47, #127d5c); border-color: transparent; color: #fff; }
  .a-tile.needs-you .a-tile-label, .a-tile.needs-you .a-tile-foot { color: rgba(255,255,255,.8); }
  .a-tile.nearly { border-color: rgba(180,83,9,.35); background: #fffbf3; }
  .a-tile.nearly .a-tile-num { color: #b45309; }
  /* Calling somebody is the most repeated action in the office, so it gets a
     button the size of a button rather than a blue underlined word. */
  .a-contacts { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .a-call { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border-radius: 9px;
    font-size: 14px; font-weight: 650; text-decoration: none; color: #fff; background: #0c6b4f;
    letter-spacing: .01em; font-variant-numeric: tabular-nums; }
  .a-call:hover { filter: brightness(1.08); }
  @media (pointer: coarse) { .a-call { min-height: 44px; } }
  /* The padlock on a customer's booking. Two states, said in words: the office
     should never have to guess whether they are editing the customer's words. */
  /* Screen-reader only: an icon button still needs a name spoken aloud. */
  .a-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
  /* Money: the figure the office is asked about on the phone, then the
     receipts, then the smallest possible form to add one. */
  .a-money { border-left: 3px solid #0f766e; }
  /* The dashboard's first line: who you are, what day it is, what needs you —
     and the two actions that start most mornings. */
  .a-greet { display: flex; flex-wrap: wrap; gap: 14px; align-items: center;
    justify-content: space-between; margin-bottom: 18px; }
  .a-greet h2 { font-size: clamp(19px, 2.2vw, 24px); margin: 0; letter-spacing: -.01em; }
  .a-greet p { margin: 4px 0 0; font-size: 13.5px; color: #6b7280; }
  .a-quick { display: flex; flex-wrap: wrap; gap: 8px; }
  /* Grouped sidebar: a quiet uppercase heading over each set of links, so the
     eleven screens read as four jobs rather than a wall of destinations. */
  .a-navhead { font-size: 10.5px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase;
    color: rgba(255,255,255,.42); margin: 18px 20px 6px; }
  .a-navhead:first-child { margin-top: 8px; }
  .a-navlink { display: flex; align-items: center; gap: 10px; }
  .a-navlink .a-count { margin-left: auto; }
  /* Choosing a photograph by looking at photographs. A slug field would be a
     memory test; this is the library, with the one in use marked. */
  .a-photopick { display: grid; gap: 10px; }
  .a-photopick-img { width: 100%; max-width: 320px; aspect-ratio: 16 / 9; object-fit: cover;
    border-radius: 12px; border: 1px solid rgba(0,0,0,.12); display: grid; place-items: center;
    background: #f3f4f6; color: #6b7280; font-size: 13px; }
  .a-photopick-choose > summary { cursor: pointer; list-style: none; display: inline-flex;
    width: fit-content; }
  .a-photopick-choose > summary::-webkit-details-marker { display: none; }
  .a-photogrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: 8px; margin: 12px 0; max-height: 320px; overflow-y: auto; padding: 2px; }
  .a-photogrid-item { position: relative; display: grid; gap: 4px; cursor: pointer; }
  .a-photogrid-item input { position: absolute; opacity: 0; pointer-events: none; }
  .a-photogrid-item img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 9px;
    border: 2px solid transparent; }
  .a-photogrid-item span { font-size: 11px; color: #6b7280; overflow: hidden; text-overflow: ellipsis;
    white-space: nowrap; }
  .a-photogrid-item input:checked + img { border-color: #0f766e; box-shadow: 0 0 0 3px rgba(15,118,110,.15); }
  .a-photogrid-item:hover img { border-color: rgba(15,118,110,.4); }
  /* Package photos are selected by looking at them. The little stage mirrors the
     selection (or a local upload) before the office commits the form. */
  .a-photo-editor { display: grid; grid-template-columns: minmax(220px, 320px) minmax(0, 1fr); gap: 18px; align-items: start; }
  .a-photo-stage { position: relative; min-height: 170px; overflow: hidden; border: 1px solid rgba(0,0,0,.1);
    border-radius: 13px; background: linear-gradient(135deg, #f4f1ea, #e8e5df); display: grid; place-items: center; }
  .a-photo-stage img { display: none; width: 100%; height: 100%; min-height: 170px; aspect-ratio: 4 / 3; object-fit: cover; }
  .a-photo-stage.has-image img { display: block; }
  .a-photo-stage [data-photo-placeholder] { padding: 18px; color: #6b7280; text-align: center; font-size: 13px; }
  .a-photo-stage.has-image [data-photo-placeholder] { display: none; }
  .a-photo-stage figcaption { position: absolute; right: 8px; bottom: 8px; left: 8px; padding: 6px 9px;
    border-radius: 7px; background: rgba(17,24,39,.72); color: #fff; font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .a-photo-stage:not(.has-image) figcaption { display: none; }
  .a-photo-library { margin-top: 12px; }
  .a-photo-library > summary { cursor: pointer; list-style: none; display: flex; flex-wrap: wrap; gap: 8px;
    align-items: center; justify-content: space-between; padding: 10px 12px; border: 1px solid rgba(0,0,0,.1);
    border-radius: 10px; background: #fff; font-size: 13px; font-weight: 650; }
  .a-photo-library > summary::-webkit-details-marker { display: none; }
  .a-photo-library > summary::after { content: 'Browse'; color: #0c6b4f; font-size: 12px; }
  .a-photo-choice-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 10px;
    max-height: 390px; overflow: auto; padding: 2px; margin-top: 10px; }
  .a-photo-option { position: relative; display: block; cursor: pointer; min-width: 0; }
  .a-photo-option > input { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .a-photo-option-card { display: grid; gap: 6px; height: 100%; padding: 6px; border: 2px solid transparent;
    border-radius: 11px; background: #f8f7f4; color: inherit; }
  .a-photo-option img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 7px; background: #e7e5e4; }
  .a-photo-option-label { font-size: 11.5px; font-weight: 650; line-height: 1.25; overflow-wrap: anywhere; }
  .a-photo-option-card small { color: #6b7280; font-size: 10.5px; }
  .a-photo-option input:checked + .a-photo-option-card { border-color: #0f766e; background: #f0f8f4; box-shadow: 0 0 0 2px rgba(15,118,110,.12); }
  .a-photo-option:focus-within .a-photo-option-card { outline: 3px solid rgba(15,118,110,.35); outline-offset: 2px; }
  .a-photo-none { display: grid; place-items: center; min-height: 96px; border-radius: 7px;
    background: linear-gradient(135deg, #f0eee9, #e5e1d8); color: #78716c; }
  .a-upload-preview { margin-top: 10px; }
  .a-upload-preview .a-photo-stage { max-width: 360px; min-height: 145px; }
  .a-upload-preview .a-photo-stage img { min-height: 145px; }
  @media (max-width: 680px) { .a-photo-editor { grid-template-columns: 1fr; } }
  /* Icon values used to be typed as code. Here the saved value has a picture,
     a readable name, and one shared searchable catalogue for every editor. */
  .a-icon-picker { display: grid; gap: 7px; }
  .a-icon-preview { display: flex; align-items: center; gap: 10px; min-height: 50px; padding: 8px 11px;
    border: 1px solid rgba(0,0,0,.09); border-radius: 10px; background: #fafaf9; }
  .a-icon-glyph { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 9px;
    color: #0c6b4f; background: rgba(12,107,79,.09); flex: 0 0 auto; }
  .a-icon-preview b { display: block; font-size: 12.5px; }
  .a-icon-preview small { display: block; margin-top: 2px; color: #6b7280; font-size: 11px; }
  .a-icon-tools { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .a-icon-tools .a-select { flex: 1 1 170px; min-width: 0; }
  .a-icon-browse { display: none; }
  .has-icon-dialog .a-icon-browse { display: inline-flex; }
  .a-icon-dialog { width: min(760px, calc(100vw - 24px)); max-height: min(82vh, 760px); padding: 18px;
    border: 1px solid rgba(0,0,0,.13); border-radius: 17px; color: inherit; background: #fff; box-shadow: 0 24px 80px rgba(0,0,0,.24); }
  .a-icon-dialog::backdrop { background: rgba(17,24,39,.48); backdrop-filter: blur(3px); }
  .a-icon-dialog-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
  .a-icon-dialog-head h2 { margin: 0; font-size: 18px; }
  .a-icon-dialog-head p { margin: 4px 0 0; color: #6b7280; font-size: 12.5px; }
  .a-icon-search { margin-bottom: 12px; }
  .a-icon-catalog { display: grid; grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 8px;
    max-height: 54vh; overflow: auto; padding: 2px; }
  .a-icon-choice { display: grid; justify-items: center; gap: 8px; min-height: 76px; padding: 10px 6px;
    border: 1px solid rgba(0,0,0,.09); border-radius: 11px; background: #fff; color: #292524; cursor: pointer; font: inherit; }
  .a-icon-choice:hover, .a-icon-choice[aria-pressed="true"] { border-color: #0c6b4f; background: #f0f8f4; color: #0c6b4f; }
  .a-icon-choice:focus-visible { outline: 3px solid rgba(15,118,110,.35); outline-offset: 2px; }
  .a-icon-choice span { font-size: 10.5px; text-align: center; line-height: 1.2; }
  .a-icon-choice[hidden] { display: none; }
  .a-icon-empty { padding: 18px; text-align: center; color: #6b7280; }
  .a-includes-card { margin-bottom: 16px; }
  .a-include-list { display: grid; gap: 9px; }
  .a-include-row { display: grid; grid-template-columns: minmax(210px, 1.1fr) minmax(180px, 1fr) auto;
    gap: 12px; align-items: end; padding: 12px; border: 1px solid rgba(0,0,0,.08); border-radius: 12px; background: #fafaf9; }
  .a-include-row .a-field { margin: 0; min-width: 0; }
  .a-include-label { min-width: 0; }
  .a-include-row .a-icon-preview { min-height: 42px; }
  .a-include-remove, .a-include-addbar { display: none; }
  .has-admin-ui .a-include-remove { display: inline-flex; }
  .has-admin-ui .a-include-addbar { display: flex; }
  @media (max-width: 700px) { .a-include-row { grid-template-columns: 1fr; } }
  /* A row you can open in place. Editing four fields should not cost a page
     load and a back button, so the row itself is the form. */
  .a-journey > summary { display: flex; gap: 12px; align-items: flex-start;
    justify-content: space-between; cursor: pointer; list-style: none; }
  .a-journey > summary::-webkit-details-marker { display: none; }
  .a-journey > summary .a-btn { flex: 0 0 auto; }
  .a-journey[open] > summary { margin-bottom: 14px; }
  .a-journeyform { border-top: 1px solid rgba(0,0,0,.08); padding-top: 14px; }
  .a-check span em { font-style: normal; color: #9ca3af; }
  .a-field span em, .a-label em { font-style: normal; font-weight: 400; color: #9ca3af; }
  /* A balance is a fact, not an alarm: said quietly on the row, in the same
     place each time, so it can be found without reading. */
  .a-item-money { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0 0; }
  .a-item-money span { font-size: 12.5px; font-weight: 600; padding: 2px 8px;
    border-radius: 999px; font-variant-numeric: tabular-nums; }
  .a-item-money .a-paid { background: #ecfdf5; color: #065f46; }
  .a-item-money .a-owed { background: #fff7ed; color: #9a3412; }
  .a-moneyhead { display: flex; flex-wrap: wrap; gap: 14px; align-items: flex-start;
    justify-content: space-between; margin-bottom: 16px; }
  .a-moneyfigure { text-align: right; line-height: 1.2; }
  .a-moneyfigure span { display: block; font-size: 11.5px; text-transform: uppercase;
    letter-spacing: .04em; color: #6b7280; }
  .a-moneyfigure b { font-size: 24px; color: #111; font-variant-numeric: tabular-nums; }
  .a-receipts { list-style: none; margin: 0 0 18px; padding: 0; }
  .a-receipt { display: flex; gap: 12px; align-items: flex-start; justify-content: space-between;
    padding: 11px 0; border-top: 1px solid rgba(0,0,0,.08); }
  .a-receipt b { font-variant-numeric: tabular-nums; }
  .a-receiptmeta { display: block; font-size: 12.5px; color: #6b7280; margin-top: 2px; }
  .a-receiptnote { margin: 4px 0 0; font-size: 13px; color: #374151; }
  .a-moneyform { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 0 12px; align-items: end; border-top: 1px solid rgba(0,0,0,.08); padding-top: 14px; }
  .a-moneyform .a-field { margin-bottom: 12px; }
  .a-moneyform .a-field span { font-size: 12.5px; font-weight: 600; color: #374151; }
  .a-moneyform .a-field span em { font-style: normal; font-weight: 400; color: #9ca3af; }
  .a-field-wide { grid-column: 1 / -1; }
  @media (min-width: 720px) { .a-moneyfigure b { font-size: 30px; } }
  .a-lock.is-locked { border-left: 3px solid #0f766e; }
  .a-lock.is-open { border-left: 3px solid #b45309; background: #fffbf3; }
  .a-lockrow { display: flex; gap: 12px; align-items: flex-start; }
  .a-lockicon { flex: 0 0 auto; display: grid; place-items: center; width: 34px; height: 34px;
    border-radius: 10px; background: rgba(15,118,110,.1); color: #0f766e; }
  .a-lock.is-open .a-lockicon { background: rgba(180,83,9,.12); color: #b45309; }
  .a-lockrow b { font-size: 14px; }
  /* A card that opens to reveal a form: keeps a rarely-used fix out of the way
     without hiding it behind another screen. */
  .a-fold { padding: 0; }
  .a-fold > summary { padding: 16px 20px; cursor: pointer; list-style: none; font-size: 14px; }
  .a-fold > summary::-webkit-details-marker { display: none; }
  .a-fold > summary::after { content: ' +'; color: #6b7280; }
  .a-fold[open] > summary::after { content: ' \2212'; }
  .a-fold[open] > summary { border-bottom: 1px solid rgba(0,0,0,.07); }
  .a-fold > form { padding: 14px 20px 18px; }
  .a-more { border-top: 1px solid rgba(0,0,0,.07); margin-top: 14px; padding-top: 12px; }
  .a-more > summary { cursor: pointer; font-size: 13.5px; font-weight: 600; color: #4b5563; list-style: none; }
  .a-more > summary::before { content: '+ '; }
  .a-more[open] > summary::before { content: '\2212 '; }
  .a-more .a-field { margin-top: 12px; }
  .a-file-hidden { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; }
  .a-photoin { display: flex; gap: 18px; align-items: flex-start; flex-wrap: wrap; }
  .a-photoin-pic { width: 190px; height: 130px; object-fit: cover; border-radius: 11px; display: block; flex: 0 0 auto;
    border: 1px solid rgba(0,0,0,.08); background: #f3f4f6; }
  .a-photoin-pic.is-empty { display: grid; place-items: center; font-size: 12.5px; color: #9ca3af; }
  .a-photoin-copy { flex: 1 1 220px; min-width: 0; }
  .a-inline { display: inline; }
  /* Tables become cards once they can no longer hold their columns.
     A horizontally scrolling table hides the last column off-screen — which is
     usually the buttons — so each row instead becomes its own block with its
     column names as labels. `data-label` on the cell supplies the name. */
  @media (max-width: 820px) {
    .a-table, .a-table tbody, .a-table tr, .a-table td { display: block; width: 100%; }
    .a-table thead { display: none; }
    .a-table tr {
      position: relative; margin-bottom: 12px; padding: 12px 14px;
      border: 1px solid rgba(0,0,0,.09); border-radius: 12px; background: #fff;
    }
    .a-table td { padding: 3px 0; border: 0; }
    .a-table td::before {
      content: attr(data-label);
      display: block; margin-bottom: 2px;
      font-size: 10.5px; font-weight: 600; letter-spacing: .07em;
      text-transform: uppercase; color: #6b7280;
    }
    .a-table td:empty { display: none; }
    /* A cell with no label (an actions row) keeps its own layout. */
    .a-table td[data-label=""]::before { display: none; }
    .a-table td[data-label=""] { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 10px; margin-top: 6px; border-top: 1px solid rgba(0,0,0,.06); }
    .a-table td[data-label=""] .a-inline-form { width: 100%; }
    .a-table .a-input { width: 100%; max-width: 160px; }
  }

  @media (max-width: 560px) {
    .a-actions { flex-direction: column; align-items: stretch; }
    .a-actions .a-btn { justify-content: center; }
    .a-card { padding: 14px 14px; border-radius: 12px; }
    .a-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .a-grid2 { grid-template-columns: 1fr; }
    .a-photoin { gap: 12px; }
    .a-photoin-pic { width: 100%; height: 160px; }
  }
</style>
</head>
<body class="admin<?= $backTo ? ' has-back' : '' ?>">
<div class="a-shell">

  <?php /* The command strip. It never scrolls away: on a phone it carries the
           back button and the launcher, which is the whole navigation. */ ?>
  <header class="a-top">
    <?php if ($backTo): ?>
    <a class="a-backbtn" href="<?= e(url($backTo[1])) ?>"><?= icon('ChevronLeft', 17) ?> <?= e($backTo[0]) ?></a>
    <a class="a-emblem-link" href="<?= e(url('admin')) ?>" aria-label="Home">
      <img class="a-emblem" src="<?= e(url('emblem.svg')) ?>" alt="">
    </a>
    <?php else: ?>
    <img class="a-emblem" src="<?= e(url('emblem.svg')) ?>" alt="">
    <?php endif ?>
    <div class="a-titlebar">
      <span class="a-appname"><?= e($here) ?></span>
      <span class="a-appwhere"><?= e(setting('company_name', 'Back office')) ?></span>
    </div>
    <div class="a-topright">
      <?php /* A real link, upgraded to a palette when the script runs. A button
               that only works with JavaScript is a dead control for the person
               whose connection dropped, which is exactly when they need it. */ ?>
      <a class="a-iconbtn" href="<?= e(url('admin/menu')) ?>" id="a-search-open"
         title="Search (press /)" aria-label="Search"><?= icon('Search', 18) ?></a>
      <a class="a-iconbtn" href="<?= e(url('home')) ?>" target="_blank" rel="noreferrer"
         title="See the website as a visitor does" aria-label="See the website"><?= icon('ArrowUpRight', 18) ?></a>
    </div>
  </header>

  <aside class="a-side">
    <div class="a-brand"><img src="<?= e(url('emblem.svg')) ?>" alt=""><?= e(setting('company_name', 'Admin')) ?></div>
    <nav class="a-nav" aria-label="Admin sections">
      <?php foreach ($navGroups as $groupLabel => $groupItems): ?>
      <?php
        // Skip a whole heading if this role cannot open anything under it: a
        // heading with no links under it is a promise the screen does not keep.
        $visible = array_filter($groupItems, static fn(array $item): bool =>
            App\Data\Users::can($role, $item[3]));
        if (!$visible) { continue; }
      ?>
      <p class="a-navhead"><?= e($groupLabel) ?></p>
      <?php foreach ($visible as [$label, $href, $glyph, $ability]): ?>
      <a class="a-navlink" href="<?= e(url($href)) ?>" <?= $isNavCurrent($href) ? 'aria-current="page"' : '' ?>>
        <?= icon($glyph, 17) ?><?= e($label) ?>
        <?php if ($href === 'admin/enquiries?kind=booking' && ($awaitingCount ?? 0) > 0): ?>
        <span class="a-count"><?= (int)$awaitingCount ?></span>
        <?php endif ?></a>
      <?php endforeach ?>
      <?php endforeach ?>
    </nav>
    <?php if (\App\Data\Users::gated()): ?>
    <form method="post" action="<?= e(url('admin/logout')) ?>" style="padding:18px 20px 0">
      <?= csrf_field() ?>
      <button class="a-btn ghost small" type="submit" style="width:100%;justify-content:center">Sign out</button>
    </form>
    <?php endif ?>
    <p class="a-who-bar" style="font-size:11.5px;color:rgba(255,255,255,.5)">
      <?= e($user['name'] ?? '') ?><br><?= e($user['email'] ?? '') ?></p>
  </aside>

  <main class="a-main">
    <?php /* The head is the page title and nothing else: the way to the website
             is the arrow in the command strip, and the way back is beside it.
             Two "view site" links on one screen is clutter, not convenience. */ ?>
    <div class="a-head">
      <h1><?= e($pageTitle ?? 'Admin') ?></h1>
    </div>

    <?php if ($flash): ?>
    <?php /* The class token has to come from the ternary, not be a bare word
             inside it, or 'ok' and 'error' would be emitted as classes. */ ?>
    <div class="a-flash <?= ($flash['type'] ?? 'ok') === 'error' ? 'is-error' : 'is-ok' ?>"><?= e($flash['message']) ?></div>
    <?php endif ?>

    <?= $content ?>
  </main>

  <?php /* The dock: five destinations, reachable with a thumb. It is the same
           list the sidebar shows on a wide screen, shortened. */ ?>
  <nav class="a-dock" aria-label="Main sections">
    <?php foreach ($dock as [$href, $label, $glyph, $ability]): ?>
    <?php if (!App\Data\Users::can($role, $ability)) { continue; } ?>
    <?php
      // Compare paths, not the whole link: Bookings and Messages are the same
      // screen with a different filter, so the query string decides which tab
      // is lit, not whether any tab is lit at all.
      $dockPath = explode('?', $href, 2)[0];
      $dockKind = '';
      if (preg_match('/kind=([a-z]+)/', $href, $km)) { $dockKind = $km[1]; }
      $on = false;
      if ($href !== 'admin/menu') {
          if ($dockPath === 'admin') {
              $on = $isHome;
          } elseif ($current === $dockPath || str_starts_with($current, rtrim($dockPath, '/') . '/')) {
              // On the inbox, the filter decides: Bookings or Messages.
              $on = $dockKind === '' ? true : ($dockKind === ($inboxKind ?? ''));
          }
      }
    ?>
    <a href="<?= e(url($href)) ?>" <?= $on ? 'aria-current="page"' : '' ?>>
      <span class="a-dockicon"><?= icon($glyph, 21) ?>
        <?php if ($href === 'admin/enquiries?kind=booking' && ($awaitingCount ?? 0) > 0): ?>
        <em class="a-dot"><?= (int)$awaitingCount ?></em>
        <?php endif ?></span>
      <span><?= e($label) ?></span></a>
    <?php endforeach ?>
  </nav>
</div>

<?php /* Search, opened with / or the button. It searches bookings, journeys and
         settings and gives you a jump link — the one thing a big screen is
         genuinely better at. Progressive: without JS the button is a link. */ ?>
<div class="a-spot" id="a-spot" hidden>
  <div class="a-spot-box" role="dialog" aria-label="Search">
    <input class="a-spot-input" id="a-spot-q" type="search" autocomplete="off"
           placeholder="Find a booking, a journey, a setting…" aria-label="Search the back office">
    <div class="a-spot-list" id="a-spot-list"></div>
    <p class="a-note" style="margin:8px 2px 0">Esc closes. ↑ ↓ to move, Enter to open.</p>
  </div>
</div>

<script>
/* A command palette, kept deliberately small: it is a shortcut for people who
   already know the site, and everything it finds is reachable without it. */
(function () {
  /* JSON_HEX_TAG matters: a customer's name is inside this script, and a name
     or a note containing a closing script tag would otherwise end this block
     and print the rest of the JavaScript down the page as text. That is exactly
     what this comment did once — writing the tag out in a comment is enough to
     close the block, which is why it is described here and not quoted. */
  var spots = <?= json_encode($searchIndex ?? [],
      JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  var panel = document.getElementById('a-spot');
  var input = document.getElementById('a-spot-q');
  var list  = document.getElementById('a-spot-list');
  if (!panel || !input || !list || !spots.length) { return; }
  var at = 0;

  function draw() {
    var q = input.value.trim().toLowerCase();
    var hits = spots.filter(function (s) {
      return !q || (s[0] + ' ' + s[1]).toLowerCase().indexOf(q) > -1;
    }).slice(0, 8);
    at = Math.min(at, Math.max(0, hits.length - 1));
    list.innerHTML = hits.map(function (s, i) {
      return '<a href="' + s[2] + '"' + (i === at ? ' aria-selected="true"' : '') +
             '><b>' + s[0] + '</b><small>' + s[1] + '</small></a>';
    }).join('') || '<p class="a-note" style="padding:8px">Nothing found.</p>';
    return hits;
  }
  function open() { panel.hidden = false; input.value = ''; at = 0; draw(); input.focus(); }
  function close() { panel.hidden = true; }
  var here = draw();

  document.getElementById('a-search-open').addEventListener('click', function (e) {
    e.preventDefault();
    open();
  });
  input.addEventListener('input', function () { at = 0; here = draw(); });
  panel.addEventListener('click', function (e) { if (e.target === panel) { close(); } });

  document.addEventListener('keydown', function (e) {
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (e.key === '/' && !typing && panel.hidden) { e.preventDefault(); open(); return; }
    if (!panel.hidden) {
      if (e.key === 'Escape') { close(); }
      if (e.key === 'ArrowDown') { e.preventDefault(); at = Math.min(at + 1, here.length - 1); draw(); }
      if (e.key === 'ArrowUp')   { e.preventDefault(); at = Math.max(at - 1, 0); draw(); }
      if (e.key === 'Enter' && here[at]) { window.location = here[at][2]; }
    }
  });
  // "b" goes back, the way a browser does — cheap, and everybody already knows it.
  document.addEventListener('keydown', function (e) {
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (e.key === 'b' && !typing && panel.hidden && !e.metaKey && !e.ctrlKey) {
      var back = document.querySelector('.a-backbtn');
      if (back) { window.location = back.href; }
    }
  });
})();
</script>
</body>
</html>
