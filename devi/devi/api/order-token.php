<?php
/**
 * DEVI BANGLES — WHATSAPP ORDER TOKEN (anti-prank / anti-abuse)
 * ----------------------------------------------------------------------------
 * The store is WhatsApp-based ecommerce: clicking "Checkout on WhatsApp"
 * opens wa.me with a pre-filled order message. Because the message is built
 * client-side in the original static site, anyone could script hundreds of
 * wa.me links in seconds and flood the shop owner's WhatsApp.
 *
 * This endpoint makes that impossible. To open the WhatsApp checkout, the
 * browser must first obtain a server-issued order token. The server:
 *
 *   • consumes rate-limit tokens (strict + order scopes per IP & per device),
 *   • enforces a minimum 60s interval between orders per device,
 *   • caps the number of orders per IP per hour (default 5),
 *   • rejects bot-filled honeypot fields,
 *   • validates the customer name / address,
 *   • recomputes the order total server-side from database prices
 *     (the client can no longer tamper with prices or quantities),
 *   • logs every order intent (IP, user-agent, items, total) so the shop
 *     owner can spot and block abusive IPs from the CMS.
 *
 * Only after all checks pass does the server return a wa.me URL with the
 * order message (including a traceable order reference) pre-filled.
 * ----------------------------------------------------------------------------
 */

require_once dirname(__DIR__) . '/includes/bootstrap.php';

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_out(['ok' => false, 'error' => 'Method not allowed.'], 405);
    exit;
}

$settings = site_settings();
$db = db();
$rl = new RateLimiter($db, $settings);
$ip = $rl->clientIp();

// 1) Blocked IPs (shop owner can add abusive visitors here from the CMS)
if ($rl->isBlocked($ip)) {
    json_out(['ok' => false, 'error' => 'Access blocked.'], 403);
    exit;
}

// 2) Device id — a persistent cookie set on first visit. Used so the same
//    phone/browser can't order repeatedly just by hopping IPs.
$deviceId = $_COOKIE['db_device'] ?? '';
if ($deviceId === '' || !preg_match('/^[a-f0-9]{32}$/', $deviceId)) {
    $deviceId = bin2hex(random_bytes(16));
    setcookie('db_device', $deviceId, [
        'expires'  => time() + 60 * 60 * 24 * 365,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

// 3) Rate limits — every request costs a token, buckets refill gradually
//    (1 token / 1.67s by default), never instantly.
$rl->guard('strict', 'ip:' . $ip);
$rl->guard('strict', 'dev:' . $deviceId);
$rl->guard('order', 'ip:' . $ip);
$rl->guard('order', 'dev:' . $deviceId);

// 4) Honeypot — bots fill hidden fields, humans don't.
$body = json_body();
if (!empty($body['hp']) || !empty($body['website'])) {
    json_out(['ok' => false, 'error' => 'Request rejected.'], 400);
    exit;
}

// 5) Input validation
$name = trim((string) ($body['name'] ?? ''));
$address = trim((string) ($body['address'] ?? ''));
$items = $body['items'] ?? [];

if (mb_strlen($name) < 2 || mb_strlen($name) > 100) {
    json_out(['ok' => false, 'error' => 'Please enter your name (2–100 characters).'], 400);
    exit;
}
if (mb_strlen($address) < 5 || mb_strlen($address) > 300) {
    json_out(['ok' => false, 'error' => 'Please enter a valid delivery address.'], 400);
    exit;
}
if (!is_array($items) || count($items) === 0 || count($items) > 50) {
    json_out(['ok' => false, 'error' => 'Your cart is empty.'], 400);
    exit;
}

// 6) Minimum interval between orders per device (default 60s)
$last = $db->prepare('SELECT MAX(created_at) AS last FROM order_intents WHERE device_id = ?');
$last->execute([$deviceId]);
$lastRow = $last->fetch();
$minInterval = (int) ($settings['rateLimit']['order']['minIntervalSeconds'] ?? 60);
if ($lastRow && $lastRow['last']) {
    $since = time() - strtotime($lastRow['last']);
    if ($since < $minInterval) {
        json_out([
            'ok' => false,
            'error' => 'You already placed an order just now. Please wait a moment before ordering again.',
            'retryAfter' => $minInterval - $since,
        ], 429);
        exit;
    }
}

// 7) Per-IP hourly cap (default 5 order intents / hour)
$maxPerHour = (int) ($settings['rateLimit']['order']['maxPerHour'] ?? 5);
$cnt = $db->prepare('SELECT COUNT(*) AS n FROM order_intents WHERE ip = ? AND created_at > (NOW() - INTERVAL 1 HOUR)');
$cnt->execute([$ip]);
if ((int) $cnt->fetch()['n'] >= $maxPerHour) {
    json_out([
        'ok' => false,
        'error' => 'Too many orders from this connection in the last hour. Please try again later.',
    ], 429);
    exit;
}

// 8) Validate products + compute the total SERVER-SIDE from DB prices
$wanted = [];
foreach ($items as $it) {
    $id = preg_replace('/[^a-z0-9\-_]/i', '', (string) ($it['id'] ?? ''));
    $qty = (int) ($it['qty'] ?? 1);
    if ($id === '' || $qty < 1 || $qty > 99) {
        json_out(['ok' => false, 'error' => 'Invalid cart contents.'], 400);
        exit;
    }
    $wanted[$id] = $qty;
}
if (count($wanted) === 0) {
    json_out(['ok' => false, 'error' => 'Your cart is empty.'], 400);
    exit;
}

$ids = array_keys($wanted);
$placeholders = implode(',', array_fill(0, count($ids), '?'));
$st = $db->prepare("SELECT slug, name, price, badge FROM products WHERE slug IN ($placeholders) AND is_active = 1");
$st->execute($ids);
$dbProducts = [];
foreach ($st->fetchAll() as $p) {
    $dbProducts[$p['slug']] = $p;
}

if (count($dbProducts) !== count($ids)) {
    json_out(['ok' => false, 'error' => 'One or more items in your cart are no longer available.'], 400);
    exit;
}

$orderItems = [];
$total = 0.0;
foreach ($ids as $id) {
    $p = $dbProducts[$id];
    $qty = $wanted[$id];
    $lineTotal = (float) $p['price'] * $qty;
    $total += $lineTotal;
    $orderItems[] = ['name' => $p['name'], 'qty' => $qty, 'price' => (float) $p['price'], 'total' => $lineTotal];
}

// 9) Log the order intent + issue the token
$ref = 'DB-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 8));
$token = bin2hex(random_bytes(16));

$ins = $db->prepare('INSERT INTO order_intents (token, ref, device_id, ip, user_agent, customer_name, customer_address, item_count, total)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
$ins->execute([
    $token, $ref, $deviceId, $ip,
    mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
    $name, $address, array_sum($wanted), $total,
]);

// 10) Build the WhatsApp message — identical format to the original site
$shopName = $settings['shop']['name'] ?? 'Devi Bangles';
$whatsapp = preg_replace('/\D/', '', (string) ($settings['contact']['whatsappNumber'] ?? ''));

$msg = "Hello {$shopName}! I'd like to place an order:\n\n";
$msg .= "Order Ref: {$ref}\n";
$msg .= "Name: {$name}\n";
$msg .= "Delivery Address: {$address}\n\n";
foreach ($orderItems as $i => $item) {
    $msg .= ($i + 1) . ". {$item['name']}\n";
    $msg .= "   Qty: {$item['qty']} x " . money($item['price']) . ' = ' . money($item['total']) . "\n";
}
$msg .= "\nTotal: " . money($total) . "\n\n";
$msg .= "Please confirm availability and delivery details. Thank you!";

$url = 'https://wa.me/' . $whatsapp . '?text=' . rawurlencode($msg);

json_out([
    'ok'     => true,
    'ref'    => $ref,
    'url'    => $url,
    'total'  => $total,
    'items'  => count($orderItems),
]);

function money(float $n): string
{
    return 'Rs. ' . number_format($n, 0);
}
