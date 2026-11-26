<?php
/**
 * DEVI BANGLES — ENVIRONMENT CHECKER
 * ----------------------------------------------------------------------------
 * Run this after deploying (on a VPS + CyberPanel, or on your local PC) to
 * verify everything the site needs is present BEFORE you start using it:
 *
 *   http://yourdomain.com/check.php        (or http://localhost/check.php)
 *
 * It checks: PHP version, required extensions (incl. GD WebP support),
 * database connectivity (using includes/db.php), writable runtime folders,
 * and the key files. Nothing is changed — this is read-only diagnostics.
 * DELETE check.php after you have everything green (don't ship it live).
 * ----------------------------------------------------------------------------
 */
// Diagnostics can reveal server configuration and database state. Keep the
// endpoint disabled on public deployments unless explicitly enabled for a
// controlled troubleshooting window; prefer running it from the CLI.
require_once __DIR__ . '/includes/env.php';
if (PHP_SAPI !== 'cli' && (!defined('DEVI_CHECK_ENABLED') || !DEVI_CHECK_ENABLED)) {
    http_response_code(404);
    exit;
}
error_reporting(E_ALL);
ini_set('display_errors', '0');

// Loading .env first matters on shared hosting, where the credentials usually
// live in .env only and includes/db.php still holds the localhost defaults.
require_once __DIR__ . '/includes/db.php';

$checks = [];
$ok = function (string $name, bool $pass, string $detail = '') use (&$checks) {
    $checks[] = ['name' => $name, 'pass' => $pass, 'detail' => $detail];
};

/* ---- PHP version ---- */
$ver = PHP_VERSION;
$ok('PHP version', version_compare($ver, '8.0', '>='), $ver . (version_compare($ver, '8.4', '>=') ? ' (recommended)' : ''));

/* ---- Required extensions ---- */
$required = [
    'pdo_mysql' => 'Database driver (MySQL/MariaDB via PDO)',
    'gd'        => 'Image processing (needed for WebP conversion)',
    'mbstring'  => 'Multibyte strings',
    'session'   => 'CMS login sessions',
    'json'      => 'JSON (built into PHP 8)',
    'fileinfo'  => 'File type detection (uploads)',
    'curl'      => 'HTTP (optional, used by some features)',
];
foreach ($required as $ext => $label) {
    $ok($label . ' (' . $ext . ')', extension_loaded($ext), extension_loaded($ext) ? 'loaded' : 'MISSING');
}

/* ---- GD WebP support (critical for CMS photo uploads) ---- */
$webpOk = false;
if (extension_loaded('gd')) {
    $gdInfo = gd_info();
    $webpOk = !empty($gdInfo['WebP Support']);
}
$ok('GD WebP support', $webpOk, $webpOk ? 'WebP encode/decode available' : 'MISSING — install GD with WebP (CyberPanel: enable the webp/gd options for your PHP version)');

/* ---- phpMyAdmin-style manual DB check ---- */
$dbFile = __DIR__ . '/includes/db.php';
$dbOk = false;
$dbDetail = '';
if (file_exists($dbFile)) {
    try {
        $pdo = db(); // uses the same XAMPP-friendly fallback as the app
        $as = db_connected_as();
        $tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
        $dbOk = in_array('settings', $tables, true) && in_array('products', $tables, true);
        $dbDetail = 'connected to "' . DB_NAME . '" as ' . ($as['label'] ?? '?')
            . ' — tables: ' . count($tables)
            . (in_array('products', $tables, true) ? ' (products: ' . $pdo->query('SELECT COUNT(*) FROM products')->fetchColumn() . ')' : '');
        if (!$dbOk) {
            $dbDetail .= ' — SEED DATA NOT IMPORTED. Import sql/seed.sql via phpMyAdmin '
                       . '(on shared hosting: sql/shared-hosting.sql).';
        }
    } catch (Throwable $e) {
        $dbDetail = 'connection failed: ' . $e->getMessage()
            . ' — check the .env / includes/db.php values (host, DB name, user, password).'
            . ' On shared hosting (InfinityFree, cPanel, …) DB_HOST is NOT localhost:'
            . ' use the MySQL hostname from your control panel (sqlXXX.infinityfree.com),'
            . ' the prefixed DB name (if0_XXXXXXX_name) and the account MySQL user.'
            . ' See deploy/DEPLOY-INFINITYFREE.md.';
    }
} else {
    $dbDetail = 'includes/db.php not found';
}
$ok('Database connection + schema', $dbOk, $dbDetail);

/* ---- Config sanity (catches the mistakes that look like DB failures) ---- */
if (DB_PASS === 'PUT_YOUR_MYSQL_PASSWORD_HERE') {
    $ok(
        'MySQL password set',
        false,
        'DB_PASS in .env is still the placeholder — replace PUT_YOUR_MYSQL_PASSWORD_HERE '
        . 'with the password from your hosting panel (InfinityFree: MySQL Details).'
    );
}
if (preg_match('/^(if0|epiz)_\d+$/i', DB_USER) && stripos(DB_NAME, DB_USER . '_') !== 0) {
    $ok(
        'Database name prefix',
        false,
        'On InfinityFree the DB name must start with "' . DB_USER . '_" (e.g. '
        . DB_USER . '_fazhon). "' . DB_NAME . '" does not — fix DB_NAME in .env.'
    );
}
if (!$dbOk && in_array(strtolower(DB_HOST), ['localhost', '127.0.0.1', '::1'], true)) {
    $ok(
        'DB_HOST',
        true,
        '"' . DB_HOST . '" is right for XAMPP/VPS, but on shared hosting it must be the '
        . 'MySQL hostname from your control panel (sqlXXX.infinityfree.com).'
    );
}

/* ---- Writable runtime folders (every CMS upload destination included) ---- */
require_once __DIR__ . '/includes/upload.php';
$writableDirs = [
    'images' => 'images (photo uploads root)',
    'cache'  => 'cache (file cache)',
    'logs'   => 'logs (login debug log)',
];
foreach (ImageUploader::FOLDERS as $f) {
    $writableDirs['images/' . $f] = 'images/' . $f . ' (CMS uploads)';
}
foreach ($writableDirs as $dir => $label) {
    $path = __DIR__ . '/' . $dir;
    if (!is_dir($path)) {
        @mkdir($path, 0775, true); // create it, then re-test below
    }
    $writable = is_dir($path) && is_writable($path);
    $ok(
        'Writable: ' . $label,
        $writable,
        $writable
            ? $path
            : $path . ' NOT writable — chmod 755 (shared hosting: FTP → right-click → CHMOD; '
              . 'VPS: chown to the web user). Uploads to this folder would fail.'
    );
}

/* ---- Key files ---- */
$keyFiles = ['index.html', 'api/site.php', 'cms/index.php', 'sql/seed.sql'];
foreach ($keyFiles as $f) {
    $ok('File: ' . $f, file_exists(__DIR__ . '/' . $f), file_exists(__DIR__ . '/' . $f) ? 'present' : 'MISSING');
}

/* ---- Render ---- */
$allOk = !in_array(false, array_column($checks, 'pass'), true);
$failCount = count(array_filter($checks, fn($c) => !$c['pass']));
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Devi Bangles — Environment Check</title>
<style>
  body{ font-family: 'Segoe UI', system-ui, sans-serif; background:#f6f3f2; color:#1c1b1b; margin:0; padding:32px 16px; }
  .wrap{ max-width:760px; margin:0 auto; }
  h1{ font-size:22px; margin:0 0 4px; }
  .sub{ color:#6d6a66; font-size:13px; margin-bottom:24px; }
  .verdict{ padding:14px 18px; border-radius:10px; font-weight:700; margin-bottom:20px; font-size:15px; }
  .verdict.ok{ background:#e4f3e9; color:#1e7a3c; border:1px solid #c8e6d1; }
  .verdict.fail{ background:#f7e3e0; color:#b22b1d; border:1px solid #f0c9c4; }
  table{ width:100%; border-collapse:collapse; background:#fff; border-radius:10px; overflow:hidden; box-shadow:0 10px 30px -18px rgba(28,27,27,.3); }
  th, td{ text-align:left; padding:11px 14px; border-bottom:1px solid #e5e2e1; font-size:13px; vertical-align:top; }
  th{ background:#1c1b1b; color:#f3f0ef; font-size:12px; text-transform:uppercase; letter-spacing:.06em; }
  tr:last-child td{ border-bottom:none; }
  .st{ font-weight:700; white-space:nowrap; }
  .st.yes{ color:#1e7a3c; } .st.no{ color:#ba1a1a; }
  .detail{ color:#6d6a66; }
  code{ background:#f0eded; padding:1px 5px; border-radius:4px; font-size:12px; }
</style>
</head>
<body>
<div class="wrap">
  <h1>Devi Bangles — Environment Check</h1>
  <p class="sub">Read-only diagnostics. Delete <code>check.php</code> from the server once everything is green.</p>
  <div class="verdict <?= $allOk ? 'ok' : 'fail' ?>">
    <?= $allOk ? '✓ All checks passed — the system is ready to use.'
               : '✗ ' . $failCount . ' check(s) failed — fix them below before using the site.' ?>
  </div>
  <table>
    <thead><tr><th style="width:42%;">Check</th><th style="width:90px;">Status</th><th>Detail</th></tr></thead>
    <tbody>
    <?php foreach ($checks as $c): ?>
      <tr>
        <td><?= htmlspecialchars($c['name']) ?></td>
        <td><span class="st <?= $c['pass'] ? 'yes' : 'no' ?>"><?= $c['pass'] ? 'OK' : 'FAIL' ?></span></td>
        <td class="detail"><?= htmlspecialchars((string) $c['detail']) ?></td>
      </tr>
    <?php endforeach; ?>
    </tbody>
  </table>
  <p class="sub" style="margin-top:16px;">
    Next steps if all green: open the store (<code>index.html</code>) and the CMS (<code>cms/</code>).
    For CyberPanel / local setup instructions see <code>README.md</code>.
  </p>
</div>
</body>
</html>
