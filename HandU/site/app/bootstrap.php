<?php
/**
 * Bootstrap: config, database, session, helpers.
 * Every request (public site, admin, API) enters through here.
 */

declare(strict_types=1);

if (PHP_VERSION_ID < 80200) {
    http_response_code(500);
    exit('This site requires PHP 8.2 or newer. The server is running PHP ' . PHP_VERSION . '.');
}

$root = dirname(__DIR__);

// Local config overrides ship defaults; the installer writes it.
$config = require __DIR__ . '/config.php';
if (is_file($root . '/config.local.php')) {
    $config = array_replace_recursive($config, require $root . '/config.local.php');
}

date_default_timezone_set($config['timezone'] ?? 'UTC');

if (!empty($config['debug'])) {
    error_reporting(E_ALL);
    ini_set('display_errors', '1');
} else {
    error_reporting(E_ALL);
    ini_set('display_errors', '0');
}

// ------------------------------------------------------------------ autoload

spl_autoload_register(function (string $class) use ($root): void {
    $map = [
        'App\\Data\\'    => '/app/data/',
        'App\\Http\\'    => '/app/http/',
        'App\\Support\\' => '/app/support/',
    ];
    foreach ($map as $prefix => $dir) {
        if (str_starts_with($class, $prefix)) {
            $file = $root . $dir . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
            if (is_file($file)) {
                require $file;
                return;
            }
        }
    }
});

// ---------------------------------------------------------------- containers

$GLOBALS['nah'] = [
    'root'   => $root,
    'config' => $config,
    'base'   => rtrim((string)($config['base_path'] ?? ''), '/'),
];

/** Absolute filesystem path to a folder inside the product. */
function nah_path(string $relative = ''): string
{
    return $GLOBALS['nah']['root'] . ($relative === '' ? '' : '/' . ltrim($relative, '/'));
}

/** Public URL path for an asset, honouring base_path. */
function url(string $path = ''): string
{
    $base = $GLOBALS['nah']['base'];
    if ($path === '') {
        return $base === '' ? '/' : $base . '/';
    }
    // Never double up a leading slash.
    return $base . '/' . ltrim($path, '/');
}

/** Read a setting loaded by App\Support\Settings. */
function setting(string $key, string $default = ''): string
{
    return App\Support\Settings::get($key, $default);
}

function config(string $key, mixed $default = null): mixed
{
    return $GLOBALS['nah']['config'][$key] ?? $default;
}

// ---------------------------------------------------------------- database

/**
 * The shared PDO handle.
 *
 * Normally a failure here ends the request with a neutral 503, because a public
 * page has nothing useful to say about a broken database. The installer is the
 * exception: it needs to *report* the failure, so it asks for a handle with
 * $throw = true and catches the PDOException itself.
 */
function db(bool $throw = false): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $config = $GLOBALS['nah']['config'];
    $root = $GLOBALS['nah']['root'];

    // An embedded SAPI keeps the interpreter between requests, so this static
    // would otherwise outlive a database rebuild (the dev server's --fresh).
    $missing = ($config['driver'] ?? 'mysql') === 'sqlite'
        ? !is_file($config['sqlite']['path'] ?? $root . '/storage/demo.sqlite')
        : false;
    if ($missing) {
        $pdo = null;
    }

    try {
        if (($config['driver'] ?? 'mysql') === 'sqlite') {
            $path = $config['sqlite']['path'] ?? $root . '/storage/demo.sqlite';
            if (!is_dir(dirname($path))) {
                mkdir(dirname($path), 0775, true);
            }
            $pdo = new PDO('sqlite:' . $path, null, null, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);
            $pdo->exec('PRAGMA journal_mode = WAL');
            $pdo->exec('PRAGMA foreign_keys = ON');
            $pdo->exec('PRAGMA busy_timeout = 5000');
            return $pdo;
        }

        $my = $config['mysql'];
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=%s',
            $my['host'], (int)$my['port'], $my['name'], $my['charset'] ?? 'utf8mb4'
        );
        $pdo = new PDO($dsn, $my['user'], $my['pass'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
        $pdo->exec("SET time_zone = '+00:00'");
        return $pdo;
    } catch (PDOException $e) {
        // A database error must never leak credentials into the page.
        error_log('DB connection failed: ' . $e->getMessage());
        if ($throw || !empty($config['debug'])) {
            throw $e;
        }
        http_response_code(503);
        echo 'The site cannot reach its database right now. Please try again shortly.';
        end_response();
    }
}

/** Run a query with bound parameters. The only way SQL is executed. */
function q(string $sql, array $params = []): PDOStatement
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return $stmt;
}

function rows(string $sql, array $params = []): array
{
    return q($sql, $params)->fetchAll();
}

function row(string $sql, array $params = []): ?array
{
    $result = q($sql, $params)->fetch();
    return $result === false ? null : $result;
}

function scalar(string $sql, array $params = [], mixed $default = null): mixed
{
    $result = q($sql, $params)->fetchColumn();
    return $result === false ? $default : $result;
}

// ---------------------------------------------------------------- session

/**
 * Sessions are only started where they are needed (admin, CSRF on forms).
 * SameSite=Lax plus the base path keeps cookies working in a subfolder.
 */
function session_start_safe(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $base = $GLOBALS['nah']['base'];
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

    $in = session_save_path();
    if (!empty($GLOBALS['nah']['config']['session_path'])) {
        $in = (string)$GLOBALS['nah']['config']['session_path'];
    }
    // A writable folder beats a host default that may not exist. Under an
    // embedded SAPI the ini path is often empty or read-only, and a session
    // that cannot be written logs everyone out on every request.
    $fallback = nah_path('storage/sessions');
    if ($in === '' || !is_dir($in) || !is_writable($in)) {
        if (!is_dir($fallback)) {
            @mkdir($fallback, 0775, true);
        }
        if (is_dir($fallback) && is_writable($fallback)) {
            $in = $fallback;
        }
    }
    if ($in !== '') {
        session_save_path($in);
    }

    session_set_cookie_params([
        'path'     => $base === '' ? '/' : $base . '/',
        'httponly' => true,
        'secure'   => $secure,
        'samesite' => 'Lax',
    ]);
    session_name('nah_session');
    session_start();
}

// ------------------------------------------------------------- dependencies

require_once __DIR__ . '/support/ResponseEnd.php';
require_once __DIR__ . '/support/helpers.php';
require_once __DIR__ . '/support/Icons.php';
require_once __DIR__ . '/support/SqlDialect.php';
require_once __DIR__ . '/support/Settings.php';
require_once __DIR__ . '/support/Media.php';
require_once __DIR__ . '/support/Money.php';
require_once __DIR__ . '/support/View.php';
require_once __DIR__ . '/support/ui.php';
require_once __DIR__ . '/support/Photo.php';
require_once __DIR__ . '/support/Migrations.php';

// Bring an existing database up to the current schema before anything reads it.
// The installer sets NAH_NO_MIGRATE: it has no database to migrate until it has
// created one.
if (!defined('NAH_NO_MIGRATE')) {
    \App\Support\Migrations::run();
}

// The requires above are idempotent; this return stops a second include from
// redeclaring the helper functions further up.
if (function_exists('nah_path')) {
    return;
}