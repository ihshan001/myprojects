<?php
/**
 * DEVI BANGLES — PUBLIC SITE API
 * ----------------------------------------------------------------------------
 * GET /api/site.php
 * Returns the whole site configuration (shop, contact, hero, trust markers,
 * categories, ACTIVE products, heritage, CTA, footer + editable page content)
 * as one JSON document shaped exactly like the old config.js, so the
 * frontend renders pixel-identically to before — but every value now comes
 * from the MySQL database and is editable in the CMS.
 *
 * PERFORMANCE / CACHING
 * ---------------------
 * The assembled payload is cached to a flat file (default TTL 60s, editable
 * in CMS → Settings → Cache). On a cache hit the request touches ZERO
 * database rows, so hundreds of concurrent visitors are served from disk
 * with microsecond latency. CMS saves purge this cache automatically.
 * ----------------------------------------------------------------------------
 */

require_once dirname(__DIR__) . '/includes/bootstrap.php';

$settings = site_settings();
$rl = new RateLimiter(db(), $settings);

// Blocked IPs are rejected site-wide.
if ($rl->isBlocked()) {
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'error' => 'Access blocked.']);
    exit;
}

// Token-bucket rate limiting (general scope: capacity 100, refill 1 token
// per 1.67 s — gradual, never an instant reset). Every request costs a token.
$rl->guard('general', 'ip:' . $rl->clientIp());

// Maintenance mode → tell the frontend to show the maintenance notice.
if (!empty($settings['maintenance'])) {
    json_out(['ok' => true, 'maintenance' => true, 'config' => null]);
    exit;
}

$cache = new Cache();

// 1) Cached settings (so TTL / headers don't require a DB read on cache hits)
$settingsCached = $cache->get('site:settings');
if ($settingsCached === null) {
    $settingsCached = $settings;
    $cache->set('site:settings', $settingsCached, settings_cache_ttl());
}

// 2) Cached full payload
$payload = $cache->get('site:config');

if ($payload === null) {
    $db = db();

    // ---- Categories -------------------------------------------------------
    $categories = [];
    $st = $db->query('SELECT slug, name, description, image, featured, wide, show_on_homepage, sort_order
                      FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC');
    foreach ($st->fetchAll() as $c) {
        $categories[] = [
            'id'              => $c['slug'],
            'name'            => $c['name'],
            'description'     => $c['description'],
            'image'           => $c['image'],
            'featured'        => (bool) $c['featured'],
            'wide'            => (bool) $c['wide'],
            'showOnHomepage'  => (bool) $c['show_on_homepage'],
        ];
    }

    // ---- Products (ACTIVE only; clients toggle active/inactive in the CMS) --
    $products = [];
    $st = $db->query('SELECT p.id, p.slug, p.name, p.price, p.image, p.badge, p.description,
                             p.featured, p.sort_order, c.slug AS category
                      FROM products p
                      JOIN categories c ON c.id = p.category_id
                      WHERE p.is_active = 1
                      ORDER BY p.sort_order ASC, p.id ASC');
    foreach ($st->fetchAll() as $p) {
        $products[] = [
            'id'          => $p['slug'],
            'name'        => $p['name'],
            'category'    => $p['category'],
            'price'       => (float) $p['price'],
            'image'       => $p['image'],
            'badge'       => (string) $p['badge'],
            'description' => $p['description'],
            'featured'    => (bool) $p['featured'],
        ];
    }

    // ---- Editable static pages ---------------------------------------------
    $pages = [];
    $st = $db->query('SELECT slug, title, eyebrow, body FROM pages');
    foreach ($st->fetchAll() as $pg) {
        $pages[$pg['slug']] = [
            'title'   => $pg['title'],
            'eyebrow' => $pg['eyebrow'],
            'body'    => $pg['body'],
        ];
    }

    $config = [
        'shop'           => $settingsCached['shop'],
        'contact'        => $settingsCached['contact'],
        'navLinksRight'  => $settingsCached['navLinksRight'],
        'hero'           => $settingsCached['hero'],
        'trustMarkers'   => $settingsCached['trustMarkers'],
        'categories'     => $categories,
        'products'       => $products,
        'heritage'       => $settingsCached['heritage'],
        'customCta'      => $settingsCached['customCta'],
        'footer'         => $settingsCached['footer'],
        'pages'          => $pages,
    ];

    $payload = ['ok' => true, 'maintenance' => false, 'config' => $config, 'generatedAt' => time()];
    $cache->set('site:config', $payload, settings_cache_ttl());
}

// Sanitize page rich text even on cache hits, so a previously cached or
// legacy page body can never bypass the current HTML allow-list.
if (isset($payload['config']['pages']) && is_array($payload['config']['pages'])) {
    foreach ($payload['config']['pages'] as &$page) {
        if (is_array($page) && isset($page['body'])) {
            $page['body'] = sanitize_page_html((string) $page['body']);
        }
    }
    unset($page);
}

$ttl = settings_cache_ttl();

// Client-side caching headers — browsers/proxies may reuse for TTL seconds.
header('Cache-Control: public, max-age=' . $ttl . ', must-revalidate');
header('Vary: Accept-Encoding');

json_out($payload);
