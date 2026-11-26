<?php
/**
 * DEVI BANGLES — AUTH (CMS sessions, login, CSRF)
 * ----------------------------------------------------------------------------
 * Two roles:
 *   • admin  — full authority: CRUD products/categories/content/users/settings,
 *              view order log, manage blocked IPs, purge cache.
 *   • client — can edit existing products and approved content/page fields,
 *              and toggle product availability; cannot create/delete records or manage users/settings.
 * ----------------------------------------------------------------------------
 */

class Auth
{
    private PDO $db;
    private bool $secure = false;

    /**
     * Send the session cookie (both the normal variant and, over HTTPS, the
     * CHIPS "Partitioned" variant) with the CURRENT session id.
     *
     * Why two variants: a Partitioned cookie is allowed in cross-site iframes
     * (embedded preview panes) even when the browser blocks third-party
     * cookies (Chrome 114+, other browsers ignore it gracefully), which is
     * exactly the situation that previously made CMS login fail in the
     * preview. Both variants carry the same id, so the server session works
     * regardless of which one the browser sends. Must be called AFTER
     * session_regenerate_id() so the cookie never carries a stale id.
     */
    private function sendSessionCookies(): void
    {
        $name = session_name();
        $id = session_id();
        if ($name === '' || $id === '') {
            return;
        }
        $base = $name . '=' . $id . '; path=/; HttpOnly; SameSite=' . ($this->secure ? 'None' : 'Lax');
        if ($this->secure) {
            $base .= '; secure';
        }
        header('Set-Cookie: ' . $base, false);
        if ($this->secure) {
            header('Set-Cookie: ' . $base . '; Partitioned', false);
        }
    }

    /** Delete the session cookie in both variants (used on logout). */
    private function clearSessionCookies(): void
    {
        $name = session_name();
        if ($name === '') {
            return;
        }
        $expiry = 'expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; path=/';
        header('Set-Cookie: ' . $name . '=; ' . $expiry, false);
        if ($this->secure) {
            header('Set-Cookie: ' . $name . '=; ' . $expiry . '; secure; SameSite=None; Partitioned', false);
        }
    }

    /** Whether the browser is talking to us over HTTPS (direct or via proxy). */
    public static function detectsHttps(): bool
    {
        // Direct TLS termination by the web server
        if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
            return true;
        }
        // Forwarded protocol headers are trustworthy only when the direct peer
        // is an explicitly configured reverse proxy; otherwise they can be
        // forged to force Secure/SameSite=None cookie handling.
        $remote = trim((string) ($_SERVER['REMOTE_ADDR'] ?? ''));
        if ($remote !== '' && class_exists('RateLimiter') && RateLimiter::isTrustedProxyForRequest($remote)) {
            foreach (['HTTP_X_FORWARDED_PROTO', 'HTTP_X_FORWARDED_SCHEME', 'HTTP_X_FORWARDED_SSL', 'HTTP_FRONT_END_HTTPS', 'HTTP_X_ARR_SSL'] as $h) {
                $v = strtolower((string) ($_SERVER[$h] ?? ''));
                if ($v === 'https' || $v === 'on') {
                    return true;
                }
            }
            if (isset($_SERVER['HTTP_CF_VISITOR']) && stripos($_SERVER['HTTP_CF_VISITOR'], 'https') !== false) {
                return true;
            }
        }
        // Known HTTPS preview/proxy hostnames (the browser always connects to
        // these over TLS even if the proxy forwards plain HTTP upstream).
        $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
        if (str_contains($host, '.e2b.app')
            || str_contains($host, '.e2b.dev')
            || str_contains($host, 'localhost.preview')) {
            return true;
        }
        return false;
    }

    public function __construct(PDO $db)
    {
        $this->db = $db;
        if (session_status() === PHP_SESSION_NONE) {
            $isHttps = self::detectsHttps();

            session_name('DEVI_CMS_SESSID');
            session_set_cookie_params([
                'lifetime' => 0,
                'path'     => '/',
                'httponly' => true,
                'secure'   => $isHttps,
                // None+Secure is REQUIRED for the session cookie to be sent in
                // a cross-site iframe (e.g. an embedded CMS preview pane) and
                // for third-party-cookie-enabled browsers. On plain HTTP we
                // fall back to Lax (Secure/None cookies would be dropped).
                'samesite' => $isHttps ? 'None' : 'Lax',
            ]);
            session_start();

            $this->secure = $isHttps;

            // Send the cookies with the current session id on EVERY response
            // (the normal variant via session params + the Partitioned variant
            // over HTTPS). This makes the session cookie storable and usable
            // in cross-site iframes (embedded preview panes) even when third-
            // party cookies are blocked. login() re-sends them after
            // session_regenerate_id() so they never carry a stale id.
            $this->sendSessionCookies();

            // TEMPORARY preview mode: when AUTH_ENABLED is false (see
            // includes/bootstrap.php), auto-login as the first active admin
            // user so the CMS can be explored without credentials.
            if (defined('AUTH_ENABLED') && !AUTH_ENABLED && !isset($_SESSION['uid'])) {
                $this->autoLogin();
            }
        }
    }

    /** Auto-login as the first active admin user (used while AUTH_ENABLED=false). */
    private function autoLogin(): void
    {
        $u = false;
        try {
            $st = $this->db->prepare('SELECT id, username, role, full_name FROM users WHERE role = ? AND is_active = 1 ORDER BY id ASC LIMIT 1');
            $st->execute(['admin']);
            $u = $st->fetch();
        } catch (Throwable $e) {
            $u = false;
        }

        if ($u) {
            $_SESSION['uid']       = (int) $u['id'];
            $_SESSION['username']  = $u['username'];
            $_SESSION['role']      = $u['role'];
            $_SESSION['full_name'] = $u['full_name'] ?? '';
        } else {
            // No admin user in the DB yet (e.g. not seeded) — synthetic admin.
            $_SESSION['uid']       = 1;
            $_SESSION['username']  = 'admin';
            $_SESSION['role']      = 'admin';
            $_SESSION['full_name'] = 'Administrator';
        }
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        $this->sendSessionCookies();
    }

    public function login(string $username, string $password): array
    {
        $st = $this->db->prepare('SELECT id, username, password_hash, role, full_name, email, is_active FROM users WHERE username = ? LIMIT 1');
        $st->execute([$username]);
        $u = $st->fetch();

        if (!$u || !password_verify($password, $u['password_hash'])) {
            return ['ok' => false, 'error' => 'Invalid username or password.'];
        }
        if ((int) $u['is_active'] !== 1) {
            return ['ok' => false, 'error' => 'This account is disabled. Contact the administrator.'];
        }

        // Gmail / email whitelist: if the admin configured allowed addresses,
        // only users whose email is on the list may log in.
        $allowedEmails = allowed_cms_emails();
        if (count($allowedEmails) > 0) {
            $userEmail = strtolower(trim((string) ($u['email'] ?? '')));
            if ($userEmail === '' || !in_array($userEmail, $allowedEmails, true)) {
                return ['ok' => false, 'error' => 'This account is not allowed to access the CMS.'];
            }
        }

        session_regenerate_id(true);
        $_SESSION['uid']       = (int) $u['id'];
        $_SESSION['username']  = $u['username'];
        $_SESSION['role']      = $u['role'];
        $_SESSION['full_name'] = $u['full_name'];
        $_SESSION['csrf']      = bin2hex(random_bytes(32));

        // After the id changed, re-send the cookies so both the normal and the
        // Partitioned variant carry the NEW session id (critical for login
        // inside cross-site iframes — a stale id would silently lose the login).
        $this->sendSessionCookies();

        $this->db->prepare('UPDATE users SET last_login = NOW() WHERE id = ?')->execute([$u['id']]);

        return ['ok' => true, 'user' => $this->current()];
    }

    public function logout(): void
    {
        $_SESSION = [];
        $this->clearSessionCookies();
        session_destroy();
    }

    public function isLoggedIn(): bool
    {
        return isset($_SESSION['uid']);
    }

    public function role(): ?string
    {
        return $_SESSION['role'] ?? null;
    }

    public function current(): ?array
    {
        if (!$this->isLoggedIn()) {
            return null;
        }
        return [
            'id'        => (int) $_SESSION['uid'],
            'username'  => $_SESSION['username'],
            'role'      => $_SESSION['role'],
            'full_name' => $_SESSION['full_name'] ?? '',
        ];
    }

    public function csrfToken(): string
    {
        return $_SESSION['csrf'] ?? '';
    }

    /** Verify CSRF token on state-changing requests. */
    public function verifyCsrf(?string $token = null): bool
    {
        $sent = $token !== null
            ? $token
            : ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['csrf'] ?? ''));
        return is_string($sent) && $sent !== '' && hash_equals($this->csrfToken(), $sent);
    }

    /** Require a logged-in user with the given role (or any role). */
    public function requireRole(?string $role = null): array
    {
        if (!$this->isLoggedIn()) {
            http_response_code(401);
            echo json_encode(['ok' => false, 'error' => 'Not authenticated.']);
            exit;
        }
        if ($role !== null && $this->role() !== $role) {
            http_response_code(403);
            echo json_encode(['ok' => false, 'error' => 'You do not have permission to perform this action.']);
            exit;
        }
        return $this->current();
    }
}
