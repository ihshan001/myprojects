<?php
/**
 * DEVI BANGLES — SHARED BOOTSTRAP
 * ----------------------------------------------------------------------------
 * Loads the database, site settings (from the `settings` table with sane
 * defaults), cache, rate limiter and auth. Used by the public API and the CMS.
 * ----------------------------------------------------------------------------
 */

require_once __DIR__ . '/env.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/Cache.php';
require_once __DIR__ . '/RateLimiter.php';
require_once __DIR__ . '/Auth.php';
require_once __DIR__ . '/Sanitizer.php';

/**
 * CMS AUTHENTICATION FLAG
 * ----------------------------------------------------------------------------
 * AUTH_ENABLED = true  -> username/password login is REQUIRED (default
 *                         credentials in sql/seed.sql: admin/admin123,
 *                         client/client123 - change them after first login).
 * AUTH_ENABLED = false -> preview mode: auto-logs-in as admin (no credentials).
 * ----------------------------------------------------------------------------
 */
if (!defined('AUTH_ENABLED')) {
    define('AUTH_ENABLED', true);
}

/**
 * Public storefront URL used by the CMS "View store" links.
 * Defaults to the relative path (works on shared hosting where the CMS lives
 * inside the site, e.g. /cms). A dedicated CMS vhost can override it with
 * `SetEnv DB_STORE_URL https://yourstore.com` (see the Apache config notes).
 */
if (!defined('STORE_URL')) {
    $envStore = getenv('DB_STORE_URL');
    define('STORE_URL', $envStore !== false && $envStore !== '' ? rtrim($envStore, '/') : '../index.html');
}

/** Settings defaults — used only until the DB is seeded. */
function default_settings(): array
{
    return [
        'shop' => [
            'name' => 'Devi Bangles', 'tagline' => 'Crafted for Eternity',
            'logoText' => 'DEVI BANGLES', 'logoImage' => '', 'monogram' => 'DB',
            'established' => '1984', 'establishedLocation' => 'Colombo',
            'regionTag' => 'Sri Lanka', 'searchPlaceholder' => 'Search products…', 'favicon' => 'images/logo/favicon.svg',
            'metaDescription' => '',
        ],
        'contact' => [
            'whatsappNumber' => '94770000000', 'phoneDisplay' => '+94 77 000 0000',
            'email' => 'concierge@devibangles.lk', 'address' => '',
            'social' => ['facebook' => '', 'instagram' => '', 'tiktok' => ''],
        ],
        'navLinksRight' => [],
        'hero' => [
            'eyebrow' => '', 'headline' => '', 'subtext' => '',
            'image' => 'images/hero/hero-main.webp',
            'primaryButton' => ['label' => 'Shop Collections', 'href' => 'pages/catalog.html'],
            'secondaryButton' => ['label' => 'Our Story', 'href' => 'index.html#heritage'],
        ],
        'trustMarkers' => [],
        'heritage' => [
            'eyebrow' => '', 'heading' => '', 'paragraph1' => '', 'paragraph2' => '',
            'quote' => '', 'image' => 'images/heritage/artisan.webp', 'stats' => [],
        ],
        'customCta' => [
            'eyebrow' => '', 'heading' => '', 'text' => '',
            'buttonLabel' => '', 'buttonMessage' => '',
        ],
        'footer' => [
            'about' => '', 'navigation' => [], 'support' => [],
            'copyright' => '© {year} DEVI BANGLES. CRAFTED FOR ETERNITY. ALL RIGHTS RESERVED.',
        ],
        'rateLimit' => [
            'general' => ['capacity' => 100, 'refillSecondsPerToken' => 1.67],
            'strict'  => ['capacity' => 50,  'refillSecondsPerToken' => 1.67],
            'order'   => ['capacity' => 5,   'refillSecondsPerToken' => 12.0],
            'login'   => ['capacity' => 10,  'refillSecondsPerToken' => 6.0],
        ],
        'cache' => ['ttl' => 60, 'enabled' => true],
        'blockedIps' => [],
        'maintenance' => false,
        'allowedCmsIps' => [],
        'allowedCmsEmails' => [],
        'announcementText' => '',
    ];
}

/**
 * Load all settings from DB (JSON per group) merged over the defaults.
 * Result is cached in a static so multiple calls within one request are free.
 */
function site_settings(): array
{
    static $settings = null;
    if ($settings !== null) {
        return $settings;
    }

    $defaults = default_settings();
    $settings = $defaults;

    try {
        $db = db();
        $rows = $db->query('SELECT `key`, `value` FROM settings')->fetchAll();
        foreach ($rows as $row) {
            if (!array_key_exists($row['key'], $defaults)) {
                continue;
            }
            $decoded = json_decode($row['value'], true);
            $default = $defaults[$row['key']];
            if (is_array($decoded) && is_array($default)) {
                $settings[$row['key']] = array_replace_recursive($default, $decoded);
            } elseif (is_array($decoded)) {
                $settings[$row['key']] = $decoded;          // array stored over scalar default
            } elseif (!is_array($default)) {
                $settings[$row['key']] = $decoded;          // scalar values (e.g. maintenance flag)
            }
        }
    } catch (Throwable $e) {
        // DB not seeded yet — defaults keep the app alive.
    }

    return $settings;
}

/** JSON response helper. */
function json_out($data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
}

/** Read JSON request body into an array. */
function json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return $_POST;
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function e(?string $s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
}

function settings_cache_ttl(): int
{
    $c = site_settings()['cache'] ?? [];
    return max(0, (int) ($c['ttl'] ?? 60));
}

/**
 * CMS ACCESS WHITELIST
 * ----------------------------------------------------------------------------
 * If a list is configured (via .env or the settings table), access is limited:
 *   allowed_cms_ips()    -> IPs allowed to open the CMS (empty = everyone)
 *   allowed_cms_emails() -> Gmail addresses allowed to log in (empty = all users)
 * ----------------------------------------------------------------------------
 */
function allowed_cms_ips(): array
{
    $fromEnv = defined('ALLOWED_CMS_IPS') ? preg_split('/[\s,]+/', ALLOWED_CMS_IPS, -1, PREG_SPLIT_NO_EMPTY) : [];
    $fromDb = site_settings()['allowedCmsIps'] ?? [];
    $merged = array_merge($fromEnv, is_array($fromDb) ? $fromDb : []);
    return array_values(array_unique(array_map('trim', $merged)));
}

function allowed_cms_emails(): array
{
    $fromEnv = defined('ALLOWED_CMS_EMAILS') ? preg_split('/[\s,]+/', ALLOWED_CMS_EMAILS, -1, PREG_SPLIT_NO_EMPTY) : [];
    $fromDb = site_settings()['allowedCmsEmails'] ?? [];
    $merged = array_merge($fromEnv, is_array($fromDb) ? $fromDb : []);
    return array_values(array_unique(array_map('strtolower', array_map('trim', $merged))));
}

/** True when the current client IP may access the CMS. */
function cms_ip_allowed(): bool
{
    $allowed = allowed_cms_ips();
    if (count($allowed) === 0) {
        return true; // no whitelist configured
    }
    $rl = new RateLimiter(db(), site_settings());
    return in_array($rl->clientIp(), $allowed, true);
}
