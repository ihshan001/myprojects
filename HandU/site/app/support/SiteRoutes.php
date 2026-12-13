<?php
/**
 * Turns the request into a route path, independent of where the site is
 * installed (root or subfolder).
 */

declare(strict_types=1);

namespace App\Support;

final class SiteRoutes
{
    public static function path(): string
    {
        $uri = (string)($_SERVER['REQUEST_URI'] ?? '/');
        $uri = explode('?', $uri, 2)[0];
        $uri = rawurldecode($uri);

        $base = (string)($GLOBALS['nah']['base'] ?? '');
        if ($base !== '' && str_starts_with($uri, $base)) {
            $uri = substr($uri, strlen($base));
        }

        $path = trim($uri, '/');

        // Any trailing .php is stripped so /index.php behaves as /.
        $path = preg_replace('/\.php$/', '', $path) ?? $path;
        $path = preg_replace('#^index$#', '', $path) ?? $path;

        return trim($path, '/');
    }
}
