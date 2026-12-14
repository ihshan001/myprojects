<?php
/**
 * Admin users and sessions.
 *
 * Password hashing is PHP's own password_hash (bcrypt by default, argon2id when
 * the host provides it). Sessions are server-side rows, not signed cookies, so
 * they can be revoked.
 */

declare(strict_types=1);

namespace App\Data;

final class Users
{
    public static function findByEmail(string $email): ?array
    {
        return row('SELECT * FROM users WHERE email = ? AND is_active = 1', [strtolower(trim($email))]);
    }

    public static function find(int $id): ?array
    {
        return row('SELECT id, email, name, role, is_active, last_login_at FROM users WHERE id = ?', [$id]);
    }

    public static function all(): array
    {
        return rows('SELECT id, email, name, role, is_active, last_login_at, created_at FROM users ORDER BY id');
    }

    public static function create(string $email, string $password, string $name = '', string $role = 'staff'): int
    {
        if (strlen($password) < 10) {
            throw new \InvalidArgumentException('Password must be at least 10 characters.');
        }
        q(
            'INSERT INTO users (email, password_hash, name, role, is_active, created_at) VALUES (?,?,?,?,1,?)',
            [strtolower(trim($email)), self::hash($password), $name, $role, now()]
        );
        return (int)db()->lastInsertId();
    }

    public static function hash(string $password): string
    {
        $algorithm = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_DEFAULT;
        return password_hash($password, $algorithm);
    }

    public static function changePassword(int $id, string $password): void
    {
        if (strlen($password) < 10) {
            throw new \InvalidArgumentException('Password must be at least 10 characters.');
        }
        q('UPDATE users SET password_hash = ? WHERE id = ?', [self::hash($password), $id]);
    }

    /**
     * Verify credentials. Returns the user row on success.
     *
     * The same message is returned for an unknown email and a wrong password so
     * the form cannot be used to discover which addresses exist.
     */
    public static function attempt(string $email, string $password): ?array
    {
        $user = self::findByEmail($email);
        if (!$user) {
            // Spend comparable time to reduce the timing difference.
            password_verify($password, '$2y$12$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMG');
            return null;
        }
        if (!password_verify($password, $user['password_hash'])) {
            return null;
        }
        if (password_needs_rehash($user['password_hash'], defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_DEFAULT)) {
            q('UPDATE users SET password_hash = ? WHERE id = ?', [self::hash($password), $user['id']]);
        }
        return $user;
    }

    // ------------------------------------------------------------ sessions

    public static function startSession(int $userId): void
    {
        session_start_safe();
        session_regenerate_id(true);         // no session fixation
        $token = bin2hex(random_bytes(32));
        $expires = gmdate('Y-m-d H:i:s', time() + 8 * 3600);

        q(
            'INSERT INTO sessions (id, user_id, ip, user_agent, created_at, expires_at) VALUES (?,?,?,?,?,?)',
            [$token, $userId, client_ip(), substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 200), now(), $expires]
        );
        q('UPDATE users SET last_login_at = ? WHERE id = ?', [now(), $userId]);
        $_SESSION['user_id'] = $userId;
        $_SESSION['session_token'] = $token;
    }

    /** The logged-in user, or null. Checks the server-side session row. */
    public static function current(): ?array
    {
        session_start_safe();
        if (empty($_SESSION['session_token'])) {
            return null;
        }
        $session = row(
            'SELECT s.*, u.email, u.name, u.role, u.is_active
               FROM sessions s JOIN users u ON u.id = s.user_id
              WHERE s.id = ?',
            [$_SESSION['session_token']]
        );
        if (!$session || strtotime($session['expires_at'] . ' UTC') < time() || (int)$session['is_active'] !== 1) {
            self::logout();
            return null;
        }
        return [
            'id' => (int)$session['user_id'],
            'email' => $session['email'],
            'name' => $session['name'],
            'role' => $session['role'],
        ];
    }

    /**
     * The back office is open for now: no sign-in, no session.
     *
     * It is one edit to restore — set GATE to true and every admin route asks for
     * a login again, exactly as before. Until then these routes act as the office
     * owner, because the gate that used to decide that is the thing turned off.
     */
    private const GATE = false;

    /**
     * What a role may do.
     *
     * The office asked for staff accounts that cannot break the site: someone
     * who answers the phone should be able to read and reply to bookings
     * without being able to delete a package or change the exchange rate. Three
     * roles cover it, and `owner` is everything.
     *
     * Kept as a single map so a screen and a POST handler cannot disagree about
     * who is allowed to do what.
     */
    public static function can(string $role, string $ability): bool
    {
        // 'admin' is what the first installer used to write; it has always meant
        // the person in charge, so it stays an owner rather than losing access
        // when this check was introduced.
        if ($role === 'owner' || $role === 'admin') {
            return true;
        }
        $staff = ['bookings.view', 'bookings.respond', 'content.view'];
        $manager = array_merge($staff, [
            'packages.view', 'packages.edit', 'departures.edit',
            'content.edit', 'photos.edit', 'dashboard.view',
        ]);

        if ($role === 'manager') {
            return in_array($ability, $manager, true);
        }
        // 'staff' — the default for someone who answers the phone.
        return in_array($ability, $staff, true) || $ability === 'dashboard.view';
    }

    /** Refuse, with a plain sentence, rather than by hiding the button alone. */
    public static function requireAbility(array $user, string $ability): void
    {
        if (!self::can((string)($user['role'] ?? 'staff'), $ability)) {
            flash('Your account does not have permission to do that. Ask the owner.', 'error');
            redirect('/admin');
        }
    }

    public static function gated(): bool
    {
        return self::GATE;
    }

    public static function requireLogin(): array
    {
        if (!self::GATE) {
            return self::owner();
        }
        $user = self::current();
        if ($user === null) {
            redirect('/admin/login');
        }
        return $user;
    }

    /** The account an un-gated back office acts as: the first active owner. */
    public static function owner(): array
    {
        $user = row(
            "SELECT id, email, name, role FROM users
              WHERE role = 'owner' AND is_active = 1
              ORDER BY id LIMIT 1"
        );
        if (!$user) {
            $user = row('SELECT id, email, name, role FROM users WHERE is_active = 1 ORDER BY id LIMIT 1');
        }
        if (!$user) {
            return ['id' => 0, 'email' => '', 'name' => 'Office', 'role' => 'owner'];
        }
        return [
            'id' => (int)$user['id'],
            'email' => $user['email'],
            'name' => $user['name'],
            'role' => $user['role'],
        ];
    }

    public static function logout(): void
    {
        session_start_safe();
        if (!empty($_SESSION['session_token'])) {
            q('DELETE FROM sessions WHERE id = ?', [$_SESSION['session_token']]);
        }
        $_SESSION = [];
        session_regenerate_id(true);
    }

    /** Housekeeping, called on each login. */
    public static function pruneSessions(): void
    {
        q('DELETE FROM sessions WHERE expires_at < ?', [now()]);
    }
}
