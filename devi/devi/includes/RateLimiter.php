<?php
/**
 * DEVI BANGLES — TOKEN BUCKET RATE LIMITER
 * ----------------------------------------------------------------------------
 * Implements the exact behaviour requested:
 *
 *   • The bucket holds a fixed capacity of tokens (100 for general API
 *     requests, 50 for sensitive endpoints — both editable in the CMS).
 *   • EVERY request consumes 1 token. When the bucket is empty the
 *     request is rejected with HTTP 429 ("Too Many Requests").
 *   • The bucket NEVER resets instantly to full on a timer. Instead it
 *     refills gradually at a fixed rate — by default 1 token every
 *     1.67 seconds (≈ 36 tokens/minute), so after draining 100 tokens
 *     it takes ~167 seconds to refill completely.
 *
 * Buckets are persisted in the `rate_limit_buckets` table so limits hold
 * across requests, workers and page reloads. Refill is computed from the
 * wall clock (last_refill), so it is exact even when traffic is sparse.
 *
 * Buckets are keyed by identifier (IP address, user id, etc.) and by
 * scope (general / strict / order / login).
 * ----------------------------------------------------------------------------
 */

class RateLimiter
{
    private PDO $db;
    private array $settings;

    /** scope => [capacity, refillSecondsPerToken] */
    private array $defaults = [
        'general' => ['capacity' => 100, 'refill' => 1.67], // public site API
        'strict'  => ['capacity' => 50,  'refill' => 1.67], // CMS writes, checkout
        'order'   => ['capacity' => 5,   'refill' => 12.0], // WhatsApp order tokens
        'login'   => ['capacity' => 10,  'refill' => 6.0],  // CMS login attempts
    ];

    public function __construct(PDO $db, array $settings = [])
    {
        $this->db = $db;
        // Accepts the FULL site settings array. Scope config lives under
        // ['rateLimit'][scope]; the blocked-IP list is a top-level key.
        $this->settings = $settings;
    }

    /** Resolve effective config for a scope (CMS settings override defaults). */
    public function configFor(string $scope): array
    {
        $s = $this->settings['rateLimit'][$scope] ?? $this->settings[$scope] ?? [];
        $d = $this->defaults[$scope] ?? $this->defaults['general'];
        return [
            'capacity' => max(1, (int) ($s['capacity'] ?? $d['capacity'])),
            'refill'   => max(0.1, (float) ($s['refillSecondsPerToken'] ?? $d['refill'])),
        ];
    }

    public function clientIp(): string
    {
        $remote = trim((string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'));
        if (!filter_var($remote, FILTER_VALIDATE_IP)) {
            $remote = '0.0.0.0';
        }
        $ip = $remote;

        // Forwarded headers are client-controlled unless REMOTE_ADDR is a
        // proxy explicitly trusted by TRUSTED_PROXY_IPS. Never let a direct
        // visitor spoof X-Forwarded-For / CF-Connecting-IP to evade limits.
        if ($this->isTrustedProxy($remote)) {
            $cloudflareIp = trim((string) ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? ''));
            if ($cloudflareIp !== '' && filter_var($cloudflareIp, FILTER_VALIDATE_IP)) {
                $ip = $cloudflareIp;
            } else {
                $chain = array_reverse(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? '')));
                foreach ($chain as $hop) {
                    $hop = trim($hop);
                    if (filter_var($hop, FILTER_VALIDATE_IP) && !$this->isTrustedProxy($hop)) {
                        $ip = $hop;
                        break;
                    }
                }
            }
        }

        // IPv6 → group by /64 to limit per residential prefix.
        if (str_contains($ip, ':')) {
            $packed = inet_pton($ip);
            if ($packed !== false && strlen($packed) === 16) {
                $packed = substr($packed, 0, 8) . str_repeat("\0", 8);
                $ip = inet_ntop($packed) ?: '::';
            }
        }
        return substr($ip, 0, 64);
    }

    /** Match an address against explicit trusted proxy IPs or CIDR ranges. */
    private function isTrustedProxy(string $ip): bool
    {
        return function_exists('trusted_proxy_ip') && trusted_proxy_ip($ip);
    }

    /** Public helper for Auth's HTTPS detection; does not require a DB connection. */
    public static function isTrustedProxyForRequest(string $ip): bool
    {
        return function_exists('trusted_proxy_ip') && trusted_proxy_ip($ip);
    }

    /** True when the IP is on the shop-owner's blocklist. */
    public function isBlocked(?string $ip = null): bool
    {
        $ip = $ip ?: $this->clientIp();
        $blocked = $this->settings['blockedIps'] ?? [];
        if (!is_array($blocked)) {
            return false;
        }
        return in_array($ip, array_map('trim', $blocked), true);
    }

    /**
     * Attempt to consume one token from the bucket for $scope+$id.
     *
     * @return array{allowed:bool, remaining:int, retryAfter:int, capacity:int, tokens:float}
     */
    public function consume(string $scope, string $id, int $cost = 1): array
    {
        $cfg = $this->configFor($scope);
        $capacity = $cfg['capacity'];
        $refill = $cfg['refill'];
        // Hash untrusted identifiers to a fixed-length key; truncation could
        // otherwise make distinct long device IDs collide in the same bucket.
        $bucketKey = substr(preg_replace('/[^a-z0-9_-]/i', '', $scope), 0, 32)
            . ':' . hash('sha256', $scope . "\0" . $id);
        $cost = max(1, $cost);

        $now = time();
        $this->db->beginTransaction();
        try {
            // Create the row once, then lock it. Without this transaction a
            // burst of concurrent requests could all read the same token count
            // and overrun the configured bucket capacity.
            $create = $this->db->prepare(
                'INSERT IGNORE INTO rate_limit_buckets (bucket_key, tokens, last_refill) VALUES (?, ?, FROM_UNIXTIME(?))'
            );
            $create->execute([$bucketKey, $capacity, $now]);

            $row = $this->db->prepare(
                'SELECT tokens, UNIX_TIMESTAMP(last_refill) AS last_refill FROM rate_limit_buckets WHERE bucket_key = ? FOR UPDATE'
            );
            $row->execute([$bucketKey]);
            $b = $row->fetch();
            if ($b === false) {
                throw new RuntimeException('Could not initialize the rate-limit bucket.');
            }

            $tokens = min((float) $capacity, max(0.0, (float) $b['tokens']));
            $lastRefill = (int) ($b['last_refill'] ?? 0);

            // Gradual refill: add (elapsed seconds ÷ seconds-per-token) tokens.
            $elapsed = max(0, $now - $lastRefill);
            if ($elapsed > 0) {
                $tokens = min($capacity, $tokens + ($elapsed / $refill));
            }

            $allowed = $tokens >= $cost;
            if ($allowed) {
                $tokens -= $cost;
            }
            $save = $this->db->prepare(
                'UPDATE rate_limit_buckets SET tokens = ?, last_refill = FROM_UNIXTIME(?), updated_at = CURRENT_TIMESTAMP WHERE bucket_key = ?'
            );
            $save->execute([$tokens, $now, $bucketKey]);
            $this->db->commit();

            if ($allowed) {
                return $this->result(true, (int) floor($tokens), 0, $capacity, $tokens);
            }

            // Not enough tokens: persist the gradual refill and report when
            // the next token will be available.
            $nextTokenIn = (int) ceil(($cost - $tokens) * $refill);
            return $this->result(false, 0, max(1, $nextTokenIn), $capacity, $tokens);
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    private function result(bool $allowed, int $remaining, int $retryAfter, int $capacity, float $tokens): array
    {
        return [
            'allowed'    => $allowed,
            'remaining'  => $remaining,
            'retryAfter' => $retryAfter,
            'capacity'   => $capacity,
            'tokens'     => round($tokens, 2),
        ];
    }

    /** Shortcut used by API endpoints: consume or emit a 429 response. */
    public function guard(string $scope, string $id, int $cost = 1): array
    {
        $r = $this->consume($scope, $id, $cost);
        if (!$r['allowed']) {
            http_response_code(429);
            header('Retry-After: ' . $r['retryAfter']);
            header('X-RateLimit-Limit: ' . $r['capacity']);
            header('X-RateLimit-Remaining: 0');
            header('X-RateLimit-Reset: ' . (time() + $r['retryAfter']));
            header('Content-Type: application/json');
            echo json_encode([
                'ok'    => false,
                'error' => 'Too many requests. Please slow down — the rate limit refills gradually (1 token per '
                         . $this->configFor($scope)['refill'] . 's), not all at once.',
                'retryAfter' => $r['retryAfter'],
            ]);
            exit;
        }
        return $r;
    }
}
