<?php
/**
 * DEVI BANGLES — CMS DASHBOARD (SPA-style shell)
 * All sections (products, categories, content, orders, users, settings)
 * are rendered by cms/js/cms.js from the JSON API (cms/api.php).
 */
require_once dirname(__DIR__) . '/includes/bootstrap.php';

$db = db();
$auth = new Auth($db);

if (!$auth->isLoggedIn()) {
    // Bounce back with a hint so the user sees WHY (usually a blocked cookie).
    header('Location: index.php?notice=session');
    exit;
}
$me = $auth->current();
$role = $me['role'];
$shopName = site_settings()['shop']['name'] ?? 'Devi Bangles';
$csrf = $auth->csrfToken();
$authDisabled = defined('AUTH_ENABLED') && !AUTH_ENABLED;

$nav = [
    ['view' => 'overview',  'icon' => '◈', 'label' => 'Overview',        'adminOnly' => false],
    ['view' => 'products',  'icon' => '❖', 'label' => 'Products',        'adminOnly' => false],
    ['view' => 'library',   'icon' => '▣', 'label' => 'Image Library',   'adminOnly' => false],
    ['view' => 'categories','icon' => '▤', 'label' => 'Categories',      'adminOnly' => true],
    ['view' => 'content',   'icon' => '✎', 'label' => 'Content & Pages', 'adminOnly' => false],
    ['view' => 'orders',    'icon' => '☏', 'label' => 'Orders / Abuse',  'adminOnly' => true],
    ['view' => 'users',     'icon' => '♟', 'label' => 'Users',           'adminOnly' => true],
    ['view' => 'settings',  'icon' => '⚙', 'label' => 'Settings',        'adminOnly' => true],
];
$visibleNav = array_values(array_filter($nav, fn($n) => !$n['adminOnly'] || $role === 'admin'));
?><!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>CMS — <?= e($shopName) ?></title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='30' fill='%23d4af37'/%3E%3Ctext x='32' y='42' font-family='Georgia,serif' font-size='26' font-weight='700' fill='%23fff' text-anchor='middle'%3EDB%3C/text%3E%3C/svg%3E">
<link rel="stylesheet" href="css/admin.css?v=13">
</head>
<body class="admin-body">
<div class="admin-shell">

  <aside class="sidebar" id="sidebar">
    <div class="sidebar-brand">
      <span class="sidebar-monogram">DB</span>
      <div>
        <strong><?= e($shopName) ?></strong>
        <span>CMS Portal</span>
      </div>
      <button class="sidebar-close" id="sidebarClose" type="button" aria-label="Close menu">✕</button>
    </div>
    <nav class="sidebar-nav" id="sidebar-nav">
      <?php foreach ($visibleNav as $n): ?>
        <button class="nav-item" data-view="<?= e($n['view']) ?>" type="button" data-tip="<?= e($n['label']) ?>">
          <span class="nav-icon"><?= $n['icon'] ?></span><span class="nav-label"><?= e($n['label']) ?></span>
        </button>
      <?php endforeach; ?>
    </nav>
    <div class="sidebar-foot">
      <button class="nav-item sidebar-collapse" id="sidebarCollapse" type="button" data-tip="Minimize sidebar">
        <span class="nav-icon" data-collapse-icon>«</span><span class="nav-label" data-collapse-label>Minimize</span>
      </button>
      <a href="<?= e(STORE_URL) ?>" target="_blank" class="view-site" data-tip="View store"><span class="nav-icon">↗</span><span class="nav-label">View store</span></a>
      <?php if (!$authDisabled): ?>
        <button class="nav-item" data-action="logout" type="button" data-tip="Log out"><span class="nav-icon">⏻</span><span class="nav-label">Log out</span></button>
      <?php endif; ?>
    </div>
  </aside>

  <div class="main-col">
    <header class="topbar">
      <button class="menu-toggle" id="menuToggle" type="button">☰</button>
      <h2 id="view-title">Overview</h2>
      <div class="topbar-right">
        <span class="role-badge role-<?= e($role) ?>"><?= e($role) ?></span>
        <span class="whoami"><?= e($me['full_name'] ?: $me['username']) ?></span>
        <button class="btn btn-ghost btn-sm" data-action="clear-cache" type="button">Clear cache</button>
      </div>
    </header>

    <main class="content">
      <?php if ($authDisabled): ?>
        <div class="preview-banner" id="preview-banner">
          <strong>Preview mode</strong> — login is temporarily disabled. You are auto-logged-in as
          <strong>admin</strong> (full authority). To restore the username/password login later, set
          <code>AUTH_ENABLED</code> to <code>true</code> in <code>includes/bootstrap.php</code>.
        </div>
      <?php endif; ?>
      <div id="view-mount" data-csrf="<?= e($csrf) ?>">
        <div class="loading">Loading…</div>
      </div>
    </main>
  </div>
</div>

<!-- Shared modal -->
<div class="modal-backdrop" id="modalBackdrop" hidden>
  <div class="modal" id="modalBox" role="dialog" aria-modal="true"></div>
</div>

<!-- Image-library picker overlay (sits ABOVE the form modal so picking an
     image never destroys the underlying product/category form) -->
<div class="modal-backdrop lib-picker" id="libPickerBackdrop" hidden>
  <div class="modal wide" id="libPickerBox" role="dialog" aria-modal="true"></div>
</div>

<div id="toastStack" class="toast-stack"></div>

<script>
  window.CMS = {
    role: <?= json_encode($role) ?>,
    csrf: <?= json_encode($csrf) ?>,
    base: "api.php"
  };
</script>
<script src="js/cms.js?v=13"></script>
</body>
</html>
