<?php
/**
 * Admin login and logout.
 */

declare(strict_types=1);

namespace App\Http;

use App\Data\Users;
use App\Support\View;

final class Auth
{
    public function login(): void
    {
        if (Users::current()) {
            redirect('/admin');
        }

        $error = null;
        if (is_post()) {
            csrf_check();
            $email = post('email');
            $password = (string)($_POST['password'] ?? '');

            // Five attempts per address per ten minutes.
            if (!rate_limit('login:' . client_ip(), 5, 600)) {
                $error = 'Too many attempts. Wait ten minutes and try again.';
            } else {
                $user = Users::attempt($email, $password);
                if ($user) {
                    Users::pruneSessions();
                    Users::startSession((int)$user['id']);
                    audit('auth.login', 'users', (int)$user['id']);
                    redirect('/admin');
                }
                $error = 'Those details do not match an account.';
            }
        }

        View::page('admin/login', [
            'title' => 'Sign in',
            'description' => '',
            'error' => $error,
            'old' => ['email' => post('email')],
        ]);
    }

    public function logout(): void
    {
        csrf_check();
        audit('auth.logout', 'users', (int)($_SESSION['user_id'] ?? 0));
        Users::logout();
        redirect('/admin/login');
    }
}
