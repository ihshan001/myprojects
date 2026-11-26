<?php
/**
 * DEVI BANGLES — CMS API ROUTER
 * ----------------------------------------------------------------------------
 * Single JSON API powering the admin portal (/cms).
 *
 * ROLE MODEL
 *   admin  — full authority over everything: CRUD products, categories,
 *            content/settings, static pages, users, order log, blocked IPs,
 *            cache purging.
 *   client — may edit existing products and approved content/page fields,
 *            plus toggle product availability; cannot create/delete records or manage admin settings.
 *
 * Every state-changing request requires a valid CSRF token
 * (header X-CSRF-Token or POST field `csrf`). All requests are
 * rate-limited with the token bucket (capacity / gradual refill).
 * ----------------------------------------------------------------------------
 */

require_once dirname(__DIR__) . '/includes/bootstrap.php';
require_once dirname(__DIR__) . '/includes/upload.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$db = db();
$settings = site_settings();
$rl = new RateLimiter($db, $settings);
$auth = new Auth($db);
$cache = new Cache();

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

/* ---- IP blocklist applies to the CMS too ------------------------------- */
if ($rl->isBlocked()) {
    json_out(['ok' => false, 'error' => 'Access blocked.'], 403);
    exit;
}

/* ---- CMS IP whitelist (optional, from .env or Settings) ---------------- */
if (!cms_ip_allowed()) {
    json_out(['ok' => false, 'error' => 'This CMS is restricted to allowed IP addresses.'], 403);
    exit;
}

/* ---- Rate limiting ------------------------------------------------------ */
// Rate limits apply to the PUBLIC login flow (brute-force protection).
// Logged-in admins/clients are NOT rate-limited — they can work without
// hitting token buckets. The public storefront API keeps its own limits.
if (!$auth->isLoggedIn()) {
    $rl->guard('general', 'cms-ip:' . $rl->clientIp());
    if ($method === 'POST') {
        $rl->guard('strict', 'cms-ip:' . $rl->clientIp());
    }
}

/* ---- Login (public) ---------------------------------------------------- */
if ($action === 'login') {
    if ($method !== 'POST') { json_out(['ok' => false, 'error' => 'Method not allowed.'], 405); exit; }
    $rl->guard('login', 'login-ip:' . $rl->clientIp());
    $body = json_body();
    $u = trim((string) ($body['username'] ?? ''));
    $p = (string) ($body['password'] ?? '');
    if ($u === '' || $p === '') {
        json_out(['ok' => false, 'error' => 'Enter your username and password.'], 400);
        exit;
    }
    json_out($auth->login($u, $p));
    exit;
}

/* ---- Everything below requires an authenticated session ---------------- */
$me = $auth->requireRole();
$role = $me['role'];

/* ---- CSRF guard for state-changing actions ------------------------------ */
$mutating = ['logout', 'product_save', 'product_delete', 'product_toggle', 'category_save',
             'category_delete', 'settings_save', 'page_save', 'user_save', 'user_delete',
             'block_ip', 'unblock_ip', 'cache_clear', 'upload'];
if (in_array($action, $mutating, true) && !$auth->verifyCsrf()) {
    json_out(['ok' => false, 'error' => 'Invalid security token. Please refresh the page.'], 419);
    exit;
}

/** Admin-only guard. */
function adminOnly(string $role): void
{
    if ($role !== 'admin') {
        json_out(['ok' => false, 'error' => 'This area is restricted to administrators.'], 403);
        exit;
    }
}

/**
 * Settings groups a CLIENT may read + edit (edit existing content only —
 * no creating new products, pages or content rows).
 */
function client_editable_groups(): array
{
    return ['contact', 'hero', 'trustMarkers', 'heritage', 'customCta'];
}

/**
 * For array-based groups, a client may change VALUES but not the number of
 * items (can't add/remove trust markers, stats, etc.). Single-object groups
 * (contact, hero, customCta) always pass.
 */
function client_edit_preserves_shape(string $group, $newValue): bool
{
    $countKeys = [
        'trustMarkers' => null,          // top-level array
        'heritage'     => 'stats',       // nested array under stats
    ];
    if (!array_key_exists($group, $countKeys)) {
        return true; // object groups: no row-count to preserve
    }
    try {
        $current = site_settings()[$group] ?? null;
    } catch (Throwable $e) {
        return true;
    }
    if ($countKeys[$group] === null) {
        $cur = is_array($current) ? count($current) : 0;
        $new = is_array($newValue) ? count($newValue) : 0;
        return $cur === $new;
    }
    $cur = (is_array($current) && isset($current[$countKeys[$group]]) && is_array($current[$countKeys[$group]]))
        ? count($current[$countKeys[$group]]) : 0;
    $new = (is_array($newValue) && isset($newValue[$countKeys[$group]]) && is_array($newValue[$countKeys[$group]]))
        ? count($newValue[$countKeys[$group]]) : 0;
    return $cur === $new;
}

switch ($action) {

    /* ================= AUTH ================= */
    case 'logout':
        $auth->logout();
        json_out(['ok' => true]);
        break;

    case 'me':
        json_out(['ok' => true, 'user' => $me, 'csrf' => $auth->csrfToken()]);
        break;

    /* ================= PRODUCTS ================= */
    case 'products':
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $per = 12;
        $search = trim((string) ($_GET['search'] ?? ''));
        $cat = trim((string) ($_GET['category'] ?? ''));
        $status = trim((string) ($_GET['status'] ?? ''));

        $where = ['1=1'];
        $params = [];
        if ($search !== '') {
            $where[] = '(p.name LIKE ? OR p.slug LIKE ?)';
            $params[] = '%' . $search . '%';
            $params[] = '%' . $search . '%';
        }
        if ($cat !== '') {
            $where[] = 'c.slug = ?';
            $params[] = $cat;
        }
        if ($status === 'active') { $where[] = 'p.is_active = 1'; }
        if ($status === 'inactive') { $where[] = 'p.is_active = 0'; }

        // Only fixed SQL fragments are added here; all request values stay in $params.
        $whereSql = implode(' AND ', $where);

        // total count for pagination
        $cntSt = $db->prepare("SELECT COUNT(*) AS n FROM products p JOIN categories c ON c.id = p.category_id WHERE $whereSql");
        $cntSt->execute($params);
        $total = (int) $cntSt->fetch()['n'];
        $totalPages = max(1, (int) ceil($total / $per));
        $page = min($page, $totalPages);
        $offset = ($page - 1) * $per;
        $sql = "SELECT p.id, p.slug, p.name, p.price, p.image, p.badge, p.description,
                       p.featured, p.is_active, p.sort_order, c.name AS category_name, c.slug AS category_slug
                FROM products p JOIN categories c ON c.id = p.category_id
                WHERE $whereSql
                ORDER BY p.sort_order ASC, p.id DESC
                LIMIT ?, ?";
        $st = $db->prepare($sql);
        foreach ($params as $index => $param) {
            $st->bindValue($index + 1, $param);
        }
        $st->bindValue(count($params) + 1, $offset, PDO::PARAM_INT);
        $st->bindValue(count($params) + 2, $per, PDO::PARAM_INT);
        $st->execute();
        $items = $st->fetchAll();

        json_out(['ok' => true, 'items' => $items, 'total' => $total, 'page' => $page, 'per' => $per]);
        break;

    /* ================= IMAGE LIBRARY (both roles can browse/count) ================= */
    case 'library':
        $base = dirname(__DIR__) . '/images';
        $exts = ['webp', 'jpg', 'jpeg', 'png', 'gif', 'svg'];
        $items = [];
        $counts = [];
        if (is_dir($base)) {
            $it = new RecursiveIteratorIterator(
                new RecursiveDirectoryIterator($base, FilesystemIterator::SKIP_DOTS)
            );
            foreach ($it as $f) {
                if (!$f->isFile()) continue;
                $ext = strtolower($f->getExtension());
                if (!in_array($ext, $exts, true)) continue;
                $rel = 'images/' . str_replace('\\', '/', $it->getSubPathName());
                $folder = $it->getSubPath() !== '' ? $it->getSubPath() : 'root';
                $info = @getimagesize($f->getPathname());
                $items[] = [
                    'path'   => $rel,
                    'folder' => $folder,
                    'name'   => $f->getFilename(),
                    'size'   => $f->getSize(),
                    'width'  => $info[0] ?? 0,
                    'height' => $info[1] ?? 0,
                ];
                $counts[$folder] = ($counts[$folder] ?? 0) + 1;
            }
        }
        usort($items, function ($a, $b) {
            return [$a['folder'], $a['name']] <=> [$b['folder'], $b['name']];
        });
        $counts['total'] = count($items);
        json_out(['ok' => true, 'items' => $items, 'counts' => $counts]);
        break;

    case 'product':
        // Read a single product — allowed for BOTH roles (clients edit products).
        $id = (int) ($_GET['id'] ?? 0);
        $st = $db->prepare('SELECT * FROM products WHERE id = ?');
        $st->execute([$id]);
        $p = $st->fetch();
        if (!$p) { json_out(['ok' => false, 'error' => 'Product not found.'], 404); break; }
        json_out(['ok' => true, 'item' => $p]);
        break;

    case 'product_save':
        // Admin: full CRUD. Client: may EDIT existing products (all fields),
        // but cannot CREATE new ones.
        $body = json_body();
        $id = (int) ($body['id'] ?? 0);
        if ($id <= 0) {
            adminOnly($role); // creating a new product = admin only
        }
        $name = trim((string) ($body['name'] ?? ''));
        $slug = strtolower(trim((string) ($body['slug'] ?? '')));
        $slug = preg_replace('/[^a-z0-9\-_]/', '-', $slug);
        $slug = trim($slug, '-');
        $categoryId = (int) ($body['category_id'] ?? 0);
        $price = (float) ($body['price'] ?? 0);
        $badge = trim((string) ($body['badge'] ?? ''));
        $description = trim((string) ($body['description'] ?? ''));
        $featured = !empty($body['featured']) ? 1 : 0;
        $active = !empty($body['is_active']) ? 1 : 0;
        $sort = (int) ($body['sort_order'] ?? 0);
        $image = trim((string) ($body['image'] ?? ''));

        if ($name === '' || $slug === '' || $categoryId < 1 || $price <= 0) {
            json_out(['ok' => false, 'error' => 'Name, slug, category and a valid price are required.'], 400);
            break;
        }
        // Unique slug check
        $dup = $db->prepare('SELECT id FROM products WHERE slug = ? AND id <> ?');
        $dup->execute([$slug, $id]);
        if ($dup->fetch()) {
            json_out(['ok' => false, 'error' => 'This product slug is already in use.'], 400);
            break;
        }
        $cat = $db->prepare('SELECT id FROM categories WHERE id = ?');
        $cat->execute([$categoryId]);
        if (!$cat->fetch()) {
            json_out(['ok' => false, 'error' => 'Selected category does not exist.'], 400);
            break;
        }

        if ($id > 0) {
            $db->prepare('UPDATE products SET name=?, slug=?, category_id=?, price=?, image=?, badge=?, description=?, featured=?, is_active=?, sort_order=? WHERE id=?')
                ->execute([$name, $slug, $categoryId, $price, $image, $badge, $description, $featured, $active, $sort, $id]);
        } else {
            $db->prepare('INSERT INTO products (name, slug, category_id, price, image, badge, description, featured, is_active, sort_order)
                          VALUES (?,?,?,?,?,?,?,?,?,?)')
                ->execute([$name, $slug, $categoryId, $price, $image, $badge, $description, $featured, $active, $sort]);
        }
        $cache->delete();
        json_out(['ok' => true, 'message' => 'Product saved.']);
        break;

    case 'product_delete':
        adminOnly($role);
        $id = (int) (json_body()['id'] ?? 0);
        $db->prepare('DELETE FROM products WHERE id = ?')->execute([$id]);
        $cache->delete();
        json_out(['ok' => true, 'message' => 'Product deleted.']);
        break;

    case 'product_toggle':
        // Allowed for both roles; clients also have limited product/content edit actions.
        $id = (int) (json_body()['id'] ?? 0);
        $active = !empty(json_body()['active']) ? 1 : 0;
        $db->prepare('UPDATE products SET is_active = ? WHERE id = ?')->execute([$active, $id]);
        $cache->delete();
        json_out(['ok' => true, 'message' => $active ? 'Product activated.' : 'Product deactivated.']);
        break;

    /* ================= CATEGORIES ================= */
    case 'categories':
        // Read-only list — available to admins AND clients (clients use it to
        // filter products). Creating/editing/deleting stays admin-only below.
        $st = $db->query('SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
                          FROM categories c ORDER BY c.sort_order ASC, c.id ASC');
        json_out(['ok' => true, 'items' => $st->fetchAll()]);
        break;

    case 'category_save':
        adminOnly($role);
        $body = json_body();
        $id = (int) ($body['id'] ?? 0);
        $name = trim((string) ($body['name'] ?? ''));
        $slug = strtolower(trim((string) ($body['slug'] ?? '')));
        $slug = preg_replace('/[^a-z0-9\-_]/', '-', $slug);
        $slug = trim($slug, '-');
        if ($name === '' || $slug === '') {
            json_out(['ok' => false, 'error' => 'Category name and slug are required.'], 400);
            break;
        }
        $dup = $db->prepare('SELECT id FROM categories WHERE slug = ? AND id <> ?');
        $dup->execute([$slug, $id]);
        if ($dup->fetch()) {
            json_out(['ok' => false, 'error' => 'This category slug is already in use.'], 400);
            break;
        }
        $fields = [
            'name' => $name, 'slug' => $slug,
            'description' => trim((string) ($body['description'] ?? '')),
            'image' => trim((string) ($body['image'] ?? '')),
            'featured' => !empty($body['featured']) ? 1 : 0,
            'wide' => !empty($body['wide']) ? 1 : 0,
            'show_on_homepage' => !empty($body['show_on_homepage']) ? 1 : 0,
            'is_active' => !empty($body['is_active']) ? 1 : 0,
            'sort_order' => (int) ($body['sort_order'] ?? 0),
        ];
        // Column names come exclusively from the fixed $fields map above; every value remains bound.
        if ($id > 0) {
            $set = implode(', ', array_map(fn($k) => "$k = ?", array_keys($fields)));
            $db->prepare("UPDATE categories SET $set WHERE id = ?")->execute([...array_values($fields), $id]);
        } else {
            $cols = implode(', ', array_keys($fields));
            $ph = implode(', ', array_fill(0, count($fields), '?'));
            $db->prepare("INSERT INTO categories ($cols) VALUES ($ph)")->execute(array_values($fields));
        }
        $cache->delete();
        json_out(['ok' => true, 'message' => 'Category saved.']);
        break;

    case 'category_delete':
        adminOnly($role);
        $id = (int) (json_body()['id'] ?? 0);
        $used = $db->prepare('SELECT COUNT(*) AS n FROM products WHERE category_id = ?');
        $used->execute([$id]);
        if ((int) $used->fetch()['n'] > 0) {
            json_out(['ok' => false, 'error' => 'This category still has products. Move or delete them first.'], 400);
            break;
        }
        $db->prepare('DELETE FROM categories WHERE id = ?')->execute([$id]);
        $cache->delete();
        json_out(['ok' => true, 'message' => 'Category deleted.']);
        break;

    /* ================= SETTINGS / CONTENT (admin only) ================= */
    case 'settings_get':
        $group = trim((string) ($_GET['group'] ?? ''));
        $allowed = ['shop', 'contact', 'navLinksRight', 'hero', 'trustMarkers', 'heritage',
                    'customCta', 'footer', 'rateLimit', 'cache', 'blockedIps', 'maintenance',
                    'allowedCmsIps', 'allowedCmsEmails'];
        if (!in_array($group, $allowed, true)) {
            json_out(['ok' => false, 'error' => 'Unknown settings group.'], 400);
            break;
        }
        // Clients may only READ the content groups they can edit.
        if ($role !== 'admin' && !in_array($group, client_editable_groups(), true)) {
            json_out(['ok' => false, 'error' => 'This area is restricted to administrators.'], 403);
            break;
        }
        json_out(['ok' => true, 'group' => $group, 'value' => $settings[$group] ?? null]);
        break;

    case 'settings_save':
        $body = json_body();
        $group = trim((string) ($body['group'] ?? ''));
        $value = $body['value'] ?? null;
        $allowed = ['shop', 'contact', 'navLinksRight', 'hero', 'trustMarkers', 'heritage',
                    'customCta', 'footer', 'rateLimit', 'cache', 'blockedIps', 'maintenance',
                    'allowedCmsIps', 'allowedCmsEmails'];
        if (!in_array($group, $allowed, true)) {
            json_out(['ok' => false, 'error' => 'Invalid settings payload.'], 400);
            break;
        }
        // Clients may edit ONLY their content groups — and for array-based
        // groups they cannot ADD or REMOVE rows (edit existing items only).
        if ($role !== 'admin') {
            if (!in_array($group, client_editable_groups(), true)) {
                json_out(['ok' => false, 'error' => 'This area is restricted to administrators.'], 403);
                break;
            }
            if (is_array($value) && !client_edit_preserves_shape($group, $value)) {
                json_out(['ok' => false, 'error' => 'You can only edit existing items — adding or removing items is for administrators.'], 403);
                break;
            }
        }
        if ($group === 'maintenance') {
            $stored = (bool) $value;
        } elseif (!is_array($value)) {
            json_out(['ok' => false, 'error' => 'Invalid settings payload.'], 400);
            break;
        } else {
            $stored = $value;
        }
        $db->prepare('INSERT INTO settings (`key`, `value`, updated_at) VALUES (?, ?, NOW())
                      ON DUPLICATE KEY UPDATE `value` = VALUES(`value`), updated_at = NOW()')
            ->execute([$group, json_encode($stored, JSON_UNESCAPED_UNICODE)]);
        $cache->delete();
        json_out(['ok' => true, 'message' => 'Settings saved.']);
        break;

    /* ================= STATIC PAGES (admin only) ================= */
    case 'pages':
        // Clients may READ the existing pages so they can edit their content.
        $st = $db->query('SELECT id, slug, title, eyebrow, body FROM pages ORDER BY id ASC');
        json_out(['ok' => true, 'items' => $st->fetchAll()]);
        break;

    case 'page_save':
        // Admin: full control. Client: may EDIT existing pages, not create new.
        $body = json_body();
        $id = (int) ($body['id'] ?? 0);
        if ($id <= 0) {
            adminOnly($role);
        }
        $slug = strtolower(trim((string) ($body['slug'] ?? '')));
        $slug = preg_replace('/[^a-z0-9\-_]/', '-', $slug);
        $title = trim((string) ($body['title'] ?? ''));
        $eyebrow = trim((string) ($body['eyebrow'] ?? ''));
        $content = sanitize_page_html((string) ($body['body'] ?? ''));
        if ($slug === '' || $title === '') {
            json_out(['ok' => false, 'error' => 'Page slug and title are required.'], 400);
            break;
        }
        if ($id > 0) {
            $db->prepare('UPDATE pages SET slug=?, title=?, eyebrow=?, body=? WHERE id=?')
                ->execute([$slug, $title, $eyebrow, $content, $id]);
        } else {
            $db->prepare('INSERT INTO pages (slug, title, eyebrow, body) VALUES (?,?,?,?)')
                ->execute([$slug, $title, $eyebrow, $content]);
        }
        $cache->delete();
        json_out(['ok' => true, 'message' => 'Page saved.']);
        break;

    /* ================= ORDER LOG + BLOCKED IPs (admin only) ================= */
    case 'orders':
        adminOnly($role);
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $per = 20;
        $total = (int) $db->query('SELECT COUNT(*) FROM order_intents')->fetchColumn();
        $totalPages = max(1, (int) ceil($total / $per));
        $page = min($page, $totalPages);
        $offset = ($page - 1) * $per;
        $st = $db->prepare("SELECT id, ref, device_id, ip, user_agent, customer_name, customer_address,
                                   item_count, total, created_at
                            FROM order_intents ORDER BY id DESC LIMIT ?, ?");
        $st->bindValue(1, $offset, PDO::PARAM_INT);
        $st->bindValue(2, $per, PDO::PARAM_INT);
        $st->execute();
        json_out(['ok' => true, 'items' => $st->fetchAll(), 'total' => $total, 'page' => $page, 'per' => $per]);
        break;

    case 'block_ip':
        adminOnly($role);
        $ip = trim((string) (json_body()['ip'] ?? ''));
        if ($ip === '') { json_out(['ok' => false, 'error' => 'No IP given.'], 400); break; }
        $blocked = $settings['blockedIps'] ?? [];
        if (!is_array($blocked)) $blocked = [];
        if (!in_array($ip, $blocked, true)) $blocked[] = $ip;
        $db->prepare('INSERT INTO settings (`key`, `value`, updated_at) VALUES (?, ?, NOW())
                      ON DUPLICATE KEY UPDATE `value` = VALUES(`value`), updated_at = NOW()')
            ->execute(['blockedIps', json_encode($blocked)]);
        $cache->delete();
        json_out(['ok' => true, 'message' => "IP $ip blocked."]);
        break;

    case 'unblock_ip':
        adminOnly($role);
        $ip = trim((string) (json_body()['ip'] ?? ''));
        $blocked = $settings['blockedIps'] ?? [];
        if (!is_array($blocked)) $blocked = [];
        $blocked = array_values(array_filter($blocked, fn($b) => $b !== $ip));
        $db->prepare('INSERT INTO settings (`key`, `value`, updated_at) VALUES (?, ?, NOW())
                      ON DUPLICATE KEY UPDATE `value` = VALUES(`value`), updated_at = NOW()')
            ->execute(['blockedIps', json_encode($blocked)]);
        $cache->delete();
        json_out(['ok' => true, 'message' => "IP $ip unblocked."]);
        break;

    /* ================= USERS (admin only) ================= */
    case 'users':
        adminOnly($role);
        $st = $db->query('SELECT id, username, role, full_name, email, is_active, last_login, created_at FROM users ORDER BY id ASC');
        json_out(['ok' => true, 'items' => $st->fetchAll()]);
        break;

    case 'user_save':
        adminOnly($role);
        $body = json_body();
        $id = (int) ($body['id'] ?? 0);
        $username = strtolower(trim((string) ($body['username'] ?? '')));
        $fullName = trim((string) ($body['full_name'] ?? ''));
        $roleNew = ($body['role'] === 'admin') ? 'admin' : 'client';
        $isActive = !empty($body['is_active']) ? 1 : 0;
        $password = (string) ($body['password'] ?? '');
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            json_out(['ok' => false, 'error' => 'Enter a valid email address (or leave blank).'], 400);
            break;
        }
        if (!preg_match('/^[a-z0-9_.-]{3,32}$/', $username)) {
            json_out(['ok' => false, 'error' => 'Username must be 3–32 chars (letters, numbers, . _ -).'], 400);
            break;
        }
        $dup = $db->prepare('SELECT id FROM users WHERE username = ? AND id <> ?');
        $dup->execute([$username, $id]);
        if ($dup->fetch()) { json_out(['ok' => false, 'error' => 'Username already exists.'], 400); break; }

        if ($id > 0) {
            if ($password !== '') {
                if (strlen($password) < 6) { json_out(['ok' => false, 'error' => 'Password must be at least 6 characters.'], 400); break; }
                $db->prepare('UPDATE users SET username=?, full_name=?, role=?, is_active=?, email=?, password_hash=? WHERE id=?')
                    ->execute([$username, $fullName, $roleNew, $isActive, $email, password_hash($password, PASSWORD_BCRYPT), $id]);
            } else {
                $db->prepare('UPDATE users SET username=?, full_name=?, role=?, is_active=?, email=? WHERE id=?')
                    ->execute([$username, $fullName, $roleNew, $isActive, $email, $id]);
            }
        } else {
            if (strlen($password) < 6) { json_out(['ok' => false, 'error' => 'Password must be at least 6 characters.'], 400); break; }
            $db->prepare('INSERT INTO users (username, password_hash, role, full_name, is_active, email) VALUES (?,?,?,?,?,?)')
                ->execute([$username, password_hash($password, PASSWORD_BCRYPT), $roleNew, $fullName, $isActive, $email]);
        }
        json_out(['ok' => true, 'message' => 'User saved.']);
        break;

    case 'user_delete':
        adminOnly($role);
        $id = (int) (json_body()['id'] ?? 0);
        if ($id === $me['id']) { json_out(['ok' => false, 'error' => 'You cannot delete your own account.'], 400); break; }
        $db->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
        json_out(['ok' => true, 'message' => 'User deleted.']);
        break;

    /* ================= CACHE (admin only) ================= */
    case 'cache_clear':
        adminOnly($role);
        $cache->delete();
        json_out(['ok' => true, 'message' => 'Cache cleared. The site will rebuild on the next visit.']);
        break;

    /* ================= IMAGE UPLOAD → WEBP (admin only) ================= */
    case 'upload':
        adminOnly($role);
        if (empty($_FILES['file'])) { json_out(['ok' => false, 'error' => 'No file uploaded.'], 400); break; }

        // The folder the CMS asked for, validated against ImageUploader::FOLDERS.
        // An unknown folder is an error — it is NEVER silently changed to
        // `misc`, which is how hero / heritage / logo photos used to be filed
        // in the wrong place.
        $folder = ImageUploader::normalizeFolder($_POST['folder'] ?? '');
        if ($folder === null) {
            json_out([
                'ok'     => false,
                'error'  => 'Unknown destination folder "' . trim((string) ($_POST['folder'] ?? ''))
                          . '". Allowed: ' . implode(', ', ImageUploader::FOLDERS) . '.',
            ], 400);
            break;
        }

        $base = trim((string) ($_POST['basename'] ?? 'image')) ?: 'image';
        $up = new ImageUploader();
        $res = $up->uploadWebp($_FILES['file'], $folder, $base);
        if ($res['ok']) {
            $cache->delete();
            json_out([
                'ok'      => true,
                'path'    => $res['path'],
                'folder'  => $res['folder'],
                'message' => 'Saved to ' . $res['path'] . ' — converted to WebP ('
                          . round($res['size'] / 1024) . ' KB).',
            ]);
        } else {
            json_out(['ok' => false, 'error' => $res['error']], 400);
        }
        break;

    /* ================= APP INFO ================= */
    case 'overview':
        $stats = [];
        if ($role === 'admin') {
            $stats['products'] = (int) $db->query('SELECT COUNT(*) FROM products')->fetchColumn();
            $stats['activeProducts'] = (int) $db->query('SELECT COUNT(*) FROM products WHERE is_active = 1')->fetchColumn();
            $stats['categories'] = (int) $db->query('SELECT COUNT(*) FROM categories')->fetchColumn();
            $stats['users'] = (int) $db->query('SELECT COUNT(*) FROM users')->fetchColumn();
            $stats['ordersToday'] = (int) $db->query('SELECT COUNT(*) FROM order_intents WHERE DATE(created_at) = CURDATE()')->fetchColumn();
            $stats['ordersTotal'] = (int) $db->query('SELECT COUNT(*) FROM order_intents')->fetchColumn();
            $stats['blockedIps'] = count($settings['blockedIps'] ?? []);
            $stats['cacheState'] = $cache->get('site:config') ? 'cached' : 'empty';
            $stats['rateBuckets'] = (int) $db->query('SELECT COUNT(*) FROM rate_limit_buckets')->fetchColumn();
        } else {
            $stats['products'] = (int) $db->query('SELECT COUNT(*) FROM products')->fetchColumn();
            $stats['activeProducts'] = (int) $db->query('SELECT COUNT(*) FROM products WHERE is_active = 1')->fetchColumn();
            $stats['inactiveProducts'] = $stats['products'] - $stats['activeProducts'];
        }
        json_out(['ok' => true, 'stats' => $stats, 'user' => $me, 'csrf' => $auth->csrfToken()]);
        break;

    default:
        json_out(['ok' => false, 'error' => 'Unknown action: ' . e($action)], 400);
}

/* keep PHP from appending stray output after JSON */
exit;
