<?php
/**
 * The installer, run for real.
 *
 * This is the path a buyer takes on a fresh cPanel host, so it is exercised end
 * to end: requirements, a live connection, config.local.php, schema.sql,
 * seed.sql, the first admin, and the lock. Nothing here is mocked.
 *
 * Run: node tools/php-run.cjs site/tests/install.php --sqlite
 */

$failures = 0;
function check(string $label, bool $ok, string $detail = ''): void
{
    global $failures;
    if (!$ok) { $failures++; }
    printf("  %s %s%s\n", $ok ? 'ok  ' : 'FAIL', $label, $ok || $detail === '' ? '' : ' — ' . $detail);
}

$_SERVER['HTTP_HOST'] = 'example.test';
$_SERVER['HTTPS'] = 'on';
$_SERVER['SCRIPT_NAME'] = '/index.php';
$_SERVER['REQUEST_METHOD'] = 'GET';
$_SERVER['REMOTE_ADDR'] = '127.0.0.1';

// A clean slate: no config, no lock, no database file.
@unlink(nah_path('config.local.php'));
@unlink(nah_path('storage/installed.lock'));
@unlink(nah_path('storage/database.sqlite'));

echo "Fresh install\n";

ob_start();
(new App\Http\Install())->handle('install');
$form = ob_get_clean();
check('installer form renders', str_contains($form, 'Install Now'));
check('  offers both drivers', str_contains($form, 'value="mysql"') && str_contains($form, 'value="sqlite"'));
check('  lists requirements', substr_count($form, '<dt>') >= 6);
check('  GD is optional, not fatal', str_contains($form, 'photo resizing'));

// Submit the form the way the browser would.
$_SERVER['REQUEST_METHOD'] = 'POST';
$_SESSION['csrf'] = 'install-test-token';
$_POST = [
    '_token' => 'install-test-token',
    'action' => 'install',
    'driver' => 'sqlite',
    'host' => 'localhost',
    'port' => '3306',
    'name' => 'demo',
    'user' => 'demo',
    'pass' => '',
    'sqlite_path' => 'storage/database.sqlite',
    'base_path' => '',
    'seed' => '1',
    'email' => 'office@example.test',
    'admin_pass' => 'a long office password',
];

ob_start();
(new App\Http\Install())->handle('install');
$done = ob_get_clean();

check('install completes', str_contains($done, 'Installed'));
check('  no errors shown', !str_contains($done, 'error-box'));
check('  config.local.php written', is_file(nah_path('config.local.php')));
check('  lock file written', is_file(nah_path('storage/installed.lock')));

echo "\nWhat landed in the database\n";

// SQLite adds `sqlite_sequence` to any database that uses AUTOINCREMENT; it is
// the engine's own bookkeeping, not one of our tables.
$tableCount = "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'";
check('schema has 27 tables', (int)scalar($tableCount, [], 0) === 27,
    (string)scalar($tableCount, [], 0));

$expected = [
    'packages' => 7, 'package_dates' => 18, 'package_includes' => 28,
    'tiers' => 3, 'settings' => 88, 'pages' => 9, 'media' => 16,
    'faqs' => 8, 'benefits' => 5, 'reviews' => 4, 'policy_sections' => 12,
    'package_hotels' => 14, 'users' => 1,
];
foreach ($expected as $table => $count) {
    $actual = (int)scalar("SELECT COUNT(*) FROM $table", [], -1);
    check('  ' . $table . ' = ' . $count, $actual === $count, 'got ' . $actual);
}

// The bug this test exists for: a semicolon inside an FAQ answer used to split
// the statement and abort the rest of the seed.
check('  the FAQ with a semicolon loaded whole',
    (int)scalar('SELECT LENGTH(answer) FROM faqs WHERE question LIKE ?', ['%visa%'], 0) > 200);
check('  seed_error is empty', scalar("SELECT value FROM schema_meta WHERE `key` = 'seed_error'", [], 'x') === '');

echo "\nThe first admin\n";
$admin = row('SELECT email, role, is_active FROM users LIMIT 1');
check('admin exists', $admin !== null);
check('  email is lowercased', $admin['email'] === 'office@example.test');
check('  role is owner', $admin['role'] === 'owner');
check('  correct password accepted', App\Data\Users::attempt('office@example.test', 'a long office password') !== null);
check('  wrong password rejected', App\Data\Users::attempt('office@example.test', 'nope') === null);
check('  hash is not the plain password',
    !str_contains((string)row('SELECT password_hash FROM users LIMIT 1')['password_hash'], 'office'));

echo "\nInstaller locks itself\n";
$_SERVER['REQUEST_METHOD'] = 'GET';
$_POST = [];
ob_start();
(new App\Http\Install())->handle('install');
$locked = ob_get_clean();
check('second visit is refused', str_contains($locked, 'Already installed'));

echo "\nThe site serves from the new database\n";
ob_start();
(new App\Http\Site())->home();
$home = ob_get_clean();
check('home renders', strlen($home) > 20000, strlen($home) . ' bytes');
check('  package names come from the database', str_contains($home, 'Classic Umrah'));
check('  prices come from the database', str_contains($home, 'LKR 459,908'));

echo "\n" . ($failures === 0 ? "PASS — a clean install works end to end\n" : "FAIL — {$failures} problem(s)\n");
exit($failures === 0 ? 0 : 1);
