<?php
/**
 * Small, shared helpers. Nothing here touches SQL.
 */

declare(strict_types=1);

/**
 * Cut text to a length without depending on mbstring.
 *
 * mb_substr is not guaranteed on shared hosts, so this falls back to a
 * word-boundary trim. Meta descriptions are the main caller and they read
 * worse mid-word anyway.
 */
function excerpt(string $text, int $length = 155): string
{
    $text = trim(preg_replace('/\s+/', ' ', $text) ?? $text);
    if ($text === '') {
        return '';
    }
    if (function_exists('mb_substr')) {
        return mb_strlen($text) <= $length ? $text : rtrim(mb_substr($text, 0, $length - 1)) . '…';
    }
    if (strlen($text) <= $length) {
        return $text;
    }
    $cut = substr($text, 0, $length - 1);
    $space = strrpos($cut, ' ');
    if ($space !== false && $space > $length * 0.6) {
        $cut = substr($cut, 0, $space);
    }
    return rtrim($cut, " ,.;:") . '…';
}

/** Escape for HTML text and attribute contexts. */
function e(?string $value): string
{
    return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** Escape, then keep line breaks. For paragraphs of user-entered copy. */
function paragraph(?string $value): string
{
    return nl2br(e($value), false);
}

function post(string $key, string $default = ''): string
{
    $value = $_POST[$key] ?? $default;
    return is_string($value) ? trim($value) : $default;
}

function get(string $key, string $default = ''): string
{
    $value = $_GET[$key] ?? $default;
    return is_string($value) ? trim($value) : $default;
}

function int_post(string $key, int $default = 0): int
{
    $value = $_POST[$key] ?? null;
    return is_numeric($value) ? (int)$value : $default;
}

function request_method(): string
{
    return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
}

function is_post(): bool
{
    return request_method() === 'POST';
}

/**
 * The response ends here.
 *
 * A plain `exit` is right for Apache, but it ends the whole PHP module under an
 * embedded SAPI: every later request fails until the process restarts. The
 * product is also demonstrated on a node dev server (tools/php-dev-server.cjs)
 * that runs PHP that way, so the two closures below leave the process in a
 * state where the next request can still start. On a web server the two behave
 * exactly like `exit`.
 */
function end_response(): never
{
    if (function_exists('fastcgi_finish_request') && PHP_SAPI !== 'embed') {
        fastcgi_finish_request();
    }
    throw new \App\Support\ResponseEnd();
}

/** Redirect, always through url() so the base path is honoured. */
function redirect(string $path, int $status = 302): never
{
    $target = preg_match('#^https?://#', $path) ? $path : url($path);
    header('Location: ' . $target, true, $status);
    end_response();
}

function json_response(array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    end_response();
}

function now(): string
{
    return gmdate('Y-m-d H:i:s');
}

function client_ip(): string
{
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);
}

/**
 * CSRF. A token per session, compared in constant time.
 */
function csrf_token(): string
{
    session_start_safe();
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="_token" value="' . e(csrf_token()) . '">';
}

function csrf_check(): void
{
    $sent = (string)($_POST['_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    if (!hash_equals(csrf_token(), $sent)) {
        http_response_code(419);
        echo 'Your session expired. Go back, reload the page and try again.';
        end_response();
    }
}

/**
 * One-time flash message, used by the admin after a save.
 */
function flash(?string $message = null, string $type = 'ok'): ?array
{
    session_start_safe();
    if ($message !== null) {
        $_SESSION['flash'] = ['message' => $message, 'type' => $type];
        return null;
    }
    $flash = $_SESSION['flash'] ?? null;
    unset($_SESSION['flash']);
    return $flash;
}

/**
 * Tiny rate limiter backed by the rate_limits table. No Redis, no extension.
 * Returns false when the bucket is over its allowance.
 */
function rate_limit(string $bucket, int $max, int $seconds): bool
{
    $key = substr($bucket, 0, 80);
    $now = now();
    $row = row('SELECT id, hits, window_start FROM rate_limits WHERE bucket = ?', [$key]);

    if (!$row) {
        try {
            q('INSERT INTO rate_limits (bucket, hits, window_start) VALUES (?, 1, ?)', [$key, $now]);
        } catch (Throwable) {
            // A race inserting the same bucket is harmless.
        }
        return true;
    }

    $elapsed = time() - strtotime($row['window_start'] . ' UTC');
    if ($elapsed > $seconds) {
        q('UPDATE rate_limits SET hits = 1, window_start = ? WHERE id = ?', [$now, $row['id']]);
        return true;
    }
    if ((int)$row['hits'] >= $max) {
        return false;
    }
    q('UPDATE rate_limits SET hits = hits + 1 WHERE id = ?', [$row['id']]);
    return true;
}

/** Write an audit entry. Called from admin mutations. */
/**
 * A phone number in the form WhatsApp needs: digits only, with a country code.
 *
 * A Sri Lankan number is written half a dozen ways — "+94 77 123 4567",
 * "0094 77 ...", "0771 234567", "077-123-4567". Stripping everything that is not
 * a digit (what this used to do) turns the first into "94771234567" and the
 * last two into "0771234567", which wa.me rejects. This normalises all of them.
 */
function phone_e164(string $phone): string
{
    $digits = preg_replace('/\D+/', '', $phone) ?? '';
    if ($digits === '') {
        return '';
    }
    if (str_starts_with($digits, '00')) {
        $digits = substr($digits, 2);          // 0094… is an international prefix
    }
    if (str_starts_with($digits, '0')) {
        $digits = '94' . substr($digits, 1);   // a local number
    } elseif (!str_starts_with($digits, '94') && strlen($digits) <= 9) {
        $digits = '94' . $digits;              // 771234567, typed without the 0
    }
    return $digits;
}

/**
 * The sub-heading a setting belongs under.
 *
 * Grouping happens by name because the settings were seeded by the design, not
 * by a plan: the first word of the key is already the subject
 * (`hero_title_1`, `gallery_intro`). Mapping those words to sentences is
 * cheaper and more honest than renaming ninety database keys.
 */
function self_setting_heading(string $key): string
{
    // Seeded under `splash` but stored as title_1 / sub_1, so the key alone
    // cannot say where they belong. Listed here rather than guessed.
    $splash = ['title_1', 'title_2', 'sub_1', 'sub_2'];
    if (in_array($key, $splash, true)) {
        return 'The screen shown while the site loads';
    }

    // Longest prefix first: 'about_photo' must win over 'about', or the photo
    // fields get filed under the About page and the heading prints twice.
    $families = [
        'about_photo' => 'The photograph on the About page',
        'stat_rating_label' => 'The numbers we quote',
        'question' => 'The quiz on WhatsApp',
        'opening' => 'The first WhatsApp message',
        'screen' => 'What the page calls itself',
        'hero' => 'The headline at the top',
        'group_strip' => 'The strip under the headline',
        'featured' => 'Featured journeys',
        'group_cta' => 'The invitation to book',
        'why' => 'Why choose us',
        'experience' => 'The experience section',
        'gallery' => 'The photo strip',
        'finale' => 'The closing section',
        'dock' => 'The bar at the bottom of a phone',
        'cta' => 'The call to action',
        'about' => 'The About page',
        'stat' => 'The numbers we quote',
        'splash' => 'The screen shown while the site loads',
    ];
    foreach ($families as $prefix => $heading) {
        if ($key === $prefix || str_starts_with($key, $prefix . '_')) {
            return $heading;
        }
    }
    return '';
}

/**
 * "2 adults, 1 child" from a stored party.
 *
 * The quantity and the noun both change, and nothing reads more like a machine
 * than "2 adult · 1 children". Used wherever a party is shown to a person.
 */
function party_words(array $party): string
{
    $words = [];
    foreach (['adults' => 'adult', 'children' => 'child', 'infants' => 'infant'] as $key => $one) {
        $n = (int)($party[$key] ?? 0);
        if ($n < 1) {
            continue;
        }
        $words[] = $n . ' ' . ($n === 1 ? $one : ($one === 'child' ? 'children' : $one . 's'));
    }
    return $words ? implode(', ', $words) : '—';
}

function audit(string $action, string $entity = '', ?int $entityId = null, string $detail = ''): void
{
    try {
        q(
            'INSERT INTO audit_log (user_id, action, entity, entity_id, detail, created_at) VALUES (?,?,?,?,?,?)',
            [$_SESSION['user_id'] ?? null, $action, $entity, $entityId, substr($detail, 0, 500), now()]
        );
    } catch (Throwable $e) {
        error_log('audit failed: ' . $e->getMessage());
    }
}

/**
 * What the office calls a booking status.
 *
 * The database stores `new`; a person reading the screen should see "Pending",
 * because that is the word the customer was given and the word that says what
 * to do next. One function, so the list, the detail page and the dashboard
 * cannot drift apart.
 */
function status_label(string $status): string
{
    return match ($status) {
        'new' => 'Pending',
        'contacted' => 'Replied',
        'booked' => 'Confirmed',
        'lost' => 'Not going',
        'expired' => 'Hold expired',
        default => ucfirst($status),
    };
}

/** The longer sentence under a status, where there is room for one. */
function status_note(string $status): string
{
    return match ($status) {
        'new' => 'Waiting for the office to call or email. We promised to get back to them.',
        'contacted' => 'The office has made contact; the booking is not confirmed yet.',
        'booked' => 'Confirmed and paid — a real booking.',
        'lost' => 'The customer did not go ahead. The seats were released.',
        'expired' => 'The hold ran out before anyone replied. Seats went back on sale.',
        default => '',
    };
}

/**
 * How long a pending website request has left before its seats go back on sale.
 *
 * Returns the whole hours left (0 once it has lapsed) and whether that is
 * close enough to act on. The office should see the clock before it runs out,
 * not discover the seats gone.
 */
function hold_hours_left(string $createdAt, int $holdHours): int
{
    $deadline = strtotime($createdAt . ' UTC') + $holdHours * 3600;
    $left = $deadline - time();
    return $left <= 0 ? 0 : (int)floor($left / 3600);
}

/**
 * "23 hours" / "40 minutes" / reads as a span, so the caller can put it in a
 * sentence: "Until 23 hours", "ends in 40 minutes", "seats released".
 */
function hold_span(string $createdAt, int $holdHours): string
{
    $deadline = strtotime($createdAt . ' UTC') + $holdHours * 3600;
    $left = $deadline - time();
    if ($left <= 0) {
        return 'no time left';
    }
    if ($left < 3600) {
        $minutes = max(1, (int)floor($left / 60));
        return $minutes . ' minute' . ($minutes === 1 ? '' : 's');
    }
    // Rounded up, not down: a booking made ten seconds ago has 23:59 left, and
    // telling the office "23 hours" when they were promised 24 reads like a bug
    // in the hold clock. Rounding up never overstates by more than an hour, and
    // it never understates.
    $hours = (int)ceil($left / 3600);
    return $hours . ' hour' . ($hours === 1 ? '' : 's');
}
