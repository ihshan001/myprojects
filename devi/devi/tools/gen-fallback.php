<?php
/**
 * Generates the hardcoded FALLBACK_CONFIG JS block for js/config.js from the
 * live (seeded) database, so the store works with zero backend (file://,
 * GitHub Pages) and falls back automatically when the DB/API is unreachable.
 *
 * Usage: php tools/gen-fallback.php <shopdir> <output-js>
 */
$shopDir = $argv[1] ?? '/home/user/devibangles';
$outFile = $argv[2] ?? $shopDir . '/js/config.fallback.js';
require $shopDir . '/includes/bootstrap.php';

$db = db();
$settings = site_settings();

function q(PDO $db, string $sql, array $p = []): array {
    $st = $db->prepare($sql);
    $st->execute($p);
    return $st->fetchAll();
}

// Categories (same shape the frontend uses)
$categories = [];
foreach (q($db, 'SELECT slug, name, description, image, featured, wide, show_on_homepage, sort_order FROM categories WHERE is_active=1 ORDER BY sort_order, id') as $c) {
    $categories[] = [
        'id' => $c['slug'], 'name' => $c['name'], 'description' => $c['description'],
        'image' => $c['image'], 'featured' => (bool)$c['featured'], 'wide' => (bool)$c['wide'],
        'showOnHomepage' => (bool)$c['show_on_homepage'],
    ];
}

// Products (ACTIVE only, like the API)
$products = [];
foreach (q($db, 'SELECT p.slug, p.name, p.price, p.image, p.badge, p.description, p.featured, c.slug AS category
                 FROM products p JOIN categories c ON c.id=p.category_id WHERE p.is_active=1
                 ORDER BY p.sort_order, p.id') as $p) {
    $products[] = [
        'id' => $p['slug'], 'name' => $p['name'], 'category' => $p['category'],
        'price' => (float)$p['price'], 'image' => $p['image'], 'badge' => (string)$p['badge'],
        'description' => $p['description'], 'featured' => (bool)$p['featured'],
    ];
}

// Pages
$pages = [];
foreach (q($db, 'SELECT slug, title, eyebrow, body FROM pages') as $pg) {
    $pages[$pg['slug']] = ['title' => $pg['title'], 'eyebrow' => $pg['eyebrow'], 'body' => $pg['body']];
}

$config = [
    'shop' => $settings['shop'],
    'contact' => $settings['contact'],
    'navLinksRight' => $settings['navLinksRight'],
    'hero' => $settings['hero'],
    'trustMarkers' => $settings['trustMarkers'],
    'categories' => $categories,
    'products' => $products,
    'heritage' => $settings['heritage'],
    'customCta' => $settings['customCta'],
    'footer' => $settings['footer'],
    'pages' => $pages,
];

$json = json_encode($config, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
$json = str_replace('</', '<\\/', $json); // safety for script embedding

$js = <<<JS
/* ============================================================================
   DEVI BANGLES — HARDCODED FALLBACK CONFIG (generated from the seed data)
   ----------------------------------------------------------------------------
   Used automatically when the site API / database is NOT reachable — e.g.
   opening index.html directly from disk (file://) or hosting on a static
   host like GitHub Pages where PHP cannot run. When the backend IS available
   (Apache/PHP + MySQL), the live data from api/site.php is used instead and
   this fallback is ignored.

   To regenerate from the database:  php tools/gen-fallback.php <shop-dir>
   ========================================================================== */
const FALLBACK_CONFIG = $json;
JS;

file_put_contents($outFile, $js);
echo "wrote $outFile (" . round(filesize($outFile) / 1024) . " KB, " . count($products) . " products, " . count($categories) . " categories)\n";
