<?php
/**
 * DEVI BANGLES — DATABASE CONNECTION
 * ----------------------------------------------------------------------------
 * Single PDO connection shared by the whole app (public API + CMS).
 * Uses prepared statements everywhere — safe against SQL injection.
 *
 * HOW CONNECTION WORKS (XAMPP-friendly):
 *   1. It first tries the credentials below (DB_USER / DB_PASS).
 *   2. If that fails, it automatically falls back to common local defaults —
 *      `root` with an empty password (the XAMPP / phpMyAdmin default) and
 *      `root` with password `root`. This means the site works right after a
 *      phpMyAdmin import even if you never created the app user.
 *
 * BEST PRACTICE: import sql/seed.sql via phpMyAdmin — it creates the
 * database, ALL tables, the seed data AND the application user for you, so
 * everything matches DB_USER/DB_PASS below with no extra steps.
 *
 * SHARED HOSTING (InfinityFree, cPanel hosts, …): you cannot create a
 * database or a user, and the DB host is NOT localhost. Create the database in
 * your control panel, import sql/shared-hosting.sql into it, then set the four
 * DB_* values in .env to the host/name/user/password the panel shows you.
 * See deploy/DEPLOY-INFINITYFREE.md for the full walkthrough.
 * ----------------------------------------------------------------------------
 */

// Values may come from the .env file (loaded first by includes/env.php).
// These are the built-in defaults used when .env is absent.
if (!defined('DB_HOST'))    define('DB_HOST', 'localhost');
if (!defined('DB_NAME'))    define('DB_NAME', 'devibangles');
if (!defined('DB_USER'))    define('DB_USER', 'devibangles');
if (!defined('DB_PASS'))    define('DB_PASS', 'devibangles_pw_2026');
if (!defined('DB_CHARSET')) define('DB_CHARSET', 'utf8mb4');

/** Which credentials actually connected (useful for check.php / debugging). */
function db_connected_as(): array
{
    static $as = null;
    if ($as !== null) {
        return $as;
    }
    // 1) the configured user, 2) XAMPP defaults (root / empty, root / root).
    // The root fallbacks only run on a local DB host — on shared hosting
    // (InfinityFree etc.) extra failed logins just burn connection attempts
    // and hide the real error, so we try the configured credentials only.
    $localHost = in_array(strtolower((string) DB_HOST), ['localhost', '127.0.0.1', '::1'], true);
    $candidates = [
        ['user' => DB_USER, 'pass' => DB_PASS, 'label' => 'configured (' . DB_USER . ')'],
    ];
    if ($localHost) {
        $candidates[] = ['user' => 'root', 'pass' => '',     'label' => 'root / empty (XAMPP default)'];
        $candidates[] = ['user' => 'root', 'pass' => 'root', 'label' => 'root / root'];
    }
    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
        // Persistent connections are fine locally, but shared hosts cap the
        // number of connections per account — don't hold them open there.
        PDO::ATTR_PERSISTENT         => $localHost,
    ];
    $lastError = '';
    foreach ($candidates as $c) {
        try {
            $pdo = new PDO(
                'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=' . DB_CHARSET,
                $c['user'], $c['pass'], $options
            );
            $as = ['user' => $c['user'], 'label' => $c['label'], 'pdo' => $pdo, 'error' => ''];
            return $as;
        } catch (PDOException $e) {
            $lastError = $e->getMessage();
            // try next candidate
        }
    }
    // No candidate worked — keep the reason for check.php / the error log
    // (never echoed to visitors: see db()).
    if ($lastError !== '') {
        error_log('[devibangles] MySQL connect failed: ' . $lastError);
    }
    $as = ['user' => '', 'label' => 'none', 'pdo' => null, 'error' => $lastError];
    return $as;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $as = db_connected_as();
    if (!$as['pdo']) {
        http_response_code(500);
        header('Content-Type: application/json');
        echo json_encode([
            'ok'    => false,
            // Deliberately generic: the exact MySQL error is written to the
            // PHP error log and shown by check.php, never to store visitors.
            'error' => 'Database connection failed. Import sql/seed.sql via phpMyAdmin '
                     . '(it creates the DB, tables, data AND the user) — or, on shared '
                     . 'hosting, import sql/shared-hosting.sql and set the DB_* values '
                     . 'in .env. Open check.php for the exact error.',
        ]);
        exit;
    }
    $pdo = $as['pdo'];
    return $pdo;
}
