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
$nav = [
  ['Dashboard', 'admin', 'House'],
  ['Packages', 'admin/packages', 'Store'],
  ['Enquiries', 'admin/enquiries', 'Mail'],
  ['Content', 'admin/content', 'PencilLine'],
  ['Settings', 'admin/settings', 'Tag'],
  ['Photos', 'admin/media', 'Images'],
  ['Staff', 'admin/users', 'Users'],
  ['Activity', 'admin/audit', 'ClipboardList'],
];
$current = trim(App\Support\SiteRoutes::path(), '/');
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
<style>
  /* Admin chrome. Layout only — colours come from the theme tokens, so a
     rebrand restyles this screen too. */
  body.admin { display: block; overflow: auto; background: var(--surface-2, #f7f4ee); min-height: 100vh; }
  .a-shell { display: grid; grid-template-columns: 232px minmax(0, 1fr); min-height: 100vh; }
  .a-side { background: var(--surface-dark, #0f2620); color: #fff; padding: 20px 0; position: sticky; top: 0; height: 100vh; overflow-y: auto; }
  .a-brand { display: flex; align-items: center; gap: 10px; padding: 0 20px 18px; font-weight: 650; font-size: 15px; }
  .a-brand img { width: 30px; height: 30px; }
  .a-nav a { display: flex; align-items: center; gap: 10px; padding: 11px 20px; color: rgba(255,255,255,.78);
             text-decoration: none; font-size: 14px; border-left: 3px solid transparent; }
  .a-nav a:hover { background: rgba(255,255,255,.06); color: #fff; }
  .a-nav a[aria-current="page"] { background: rgba(255,255,255,.1); color: #fff; border-left-color: var(--accent, #bc841a); }
  .a-nav .ui-icon { opacity: .8; }
  .a-main { padding: 28px clamp(16px, 3vw, 40px) 60px; max-width: 1180px; }
  .a-head { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; margin-bottom: 22px; }
  .a-head h1 { font-size: 24px; font-weight: 650; margin: 0; }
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
  .a-pill.lost, .a-pill.expired { background: #f3f4f6; color: #6b7280; }
  .a-media-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 14px; }
  .a-media { border: 1px solid rgba(0,0,0,.08); border-radius: 12px; overflow: hidden; background: #fff; }
  .a-media img { width: 100%; aspect-ratio: 4/3; object-fit: cover; display: block; background: #eee; }
  .a-media div { padding: 8px 10px; font-size: 12px; }
  .a-media code { font-size: 11px; color: #6b7280; word-break: break-all; }
  .a-note { font-size: 12.5px; color: #6b7280; margin: 6px 0 0; }
  .a-inline { display: inline; }
  @media (max-width: 760px) {
    .a-shell { grid-template-columns: 1fr; }
    .a-side { position: static; height: auto; }
    .a-nav { display: flex; overflow-x: auto; }
    .a-nav a { border-left: 0; border-bottom: 3px solid transparent; white-space: nowrap; }
    .a-nav a[aria-current="page"] { border-bottom-color: var(--accent, #bc841a); }
  }
</style>
</head>
<body class="admin">
<div class="a-shell">
  <aside class="a-side">
    <div class="a-brand"><img src="<?= e(url('emblem.svg')) ?>" alt=""><?= e(setting('company_name', 'Admin')) ?></div>
    <nav class="a-nav" aria-label="Admin sections">
      <?php foreach ($nav as [$label, $href, $glyph]): ?>
      <a href="<?= e(url($href)) ?>" <?= $current === $href ? 'aria-current="page"' : '' ?>>
        <?= icon($glyph, 17) ?><?= e($label) ?></a>
      <?php endforeach ?>
    </nav>
    <form method="post" action="<?= e(url('admin/logout')) ?>" style="padding:18px 20px 0">
      <?= csrf_field() ?>
      <button class="a-btn ghost small" type="submit" style="width:100%;justify-content:center">Sign out</button>
    </form>
    <p style="padding:10px 20px;font-size:11.5px;color:rgba(255,255,255,.5)">
      <?= e($user['email'] ?? '') ?></p>
  </aside>

  <main class="a-main">
    <div class="a-head">
      <h1><?= e($pageTitle ?? 'Admin') ?></h1>
      <a class="a-btn ghost small" href="<?= e(url('home')) ?>" target="_blank" rel="noreferrer">View site ↗</a>
    </div>

    <?php if ($flash): ?>
    <?php /* The class token has to come from the ternary, not be a bare word
             inside it, or 'ok' and 'error' would be emitted as classes. */ ?>
    <div class="a-flash <?= ($flash['type'] ?? 'ok') === 'error' ? 'is-error' : 'is-ok' ?>"><?= e($flash['message']) ?></div>
    <?php endif ?>

    <?= $content ?>
  </main>
</div>
</body>
</html>
