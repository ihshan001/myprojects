<?php
/**
 * Front controller.
 *
 * The only public entry point. Every URL is resolved here so that the site
 * works the same on a plain cPanel host without mod_rewrite tricks beyond the
 * one .htaccess rule.
 *
 * If the installer has not run, everything redirects to /install.
 */

declare(strict_types=1);

$root = dirname(__DIR__);

// Not installed yet: hand over to the wizard.
if (!is_file($root . '/config.local.php') && !is_file($root . '/storage/demo.sqlite')) {
    $prefix = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
    if (!str_contains($_SERVER['SCRIPT_NAME'] ?? '', '/install/')) {
        header('Location: ' . $prefix . '/install/index.php');
        exit;
    }
}

require $root . '/app/bootstrap.php';

use App\Http\Admin;
use App\Http\Api;
use App\Http\Install;
use App\Http\Site;
use App\Http\Auth;

$path = SiteRoutes::path();

// --------------------------------------------------------------- dispatch

$method = request_method();

try {
    // The installer is served from its own folder but routed here for parity.
    if (str_starts_with($path, 'install')) {
        (new Install())->handle($path);
        return;
    }

    // Admin area. Login and logout are handled before the guard.
    if ($path === 'admin/login') {
        (new Auth())->login();
        return;
    }
    if ($path === 'admin/logout') {
        (new Auth())->logout();
        return;
    }
    if (str_starts_with($path, 'admin')) {
        (new Admin())->handle($path);
        return;
    }

    // JSON API.
    if (str_starts_with($path, 'api/')) {
        (new Api())->handle(substr($path, 4), $method);
        return;
    }

    // Machine files.
    match ($path) {
        'sitemap.xml' => (new Site())->sitemap(),
        'robots.txt'  => (new Site())->robots(),
        'health'      => (new Site())->health(),
        default       => null,
    };
    if (in_array($path, ['sitemap.xml', 'robots.txt', 'health'], true)) {
        return;
    }

    // Public pages.
    $site = new Site();

    if ($method === 'POST' && $path === 'submit') {
        $site->submit();
        return;
    }

    // Package detail needs one path segment.
    if (preg_match('#^package/([a-z0-9\-]+)$#', $path, $m)) {
        $site->package($m[1]);
        return;
    }

    match ($path) {
        '', 'home'                => $site->home(),
        'splash'                  => $site->splash(),
        'packages'                => $site->packages(),
        'departures'              => $site->departures(),
        'booking'                 => $site->booking(),
        'thanks'                  => $site->thanks(),
        'menu'                    => $site->menu(),
        'gallery'                 => $site->gallery(),
        'about', 'why-us', 'faqs' => $site->page($path),
        // /contact is the contact details page; /message carries the form. A
        // ?form=1 on /contact opens the form the button links to.
        'contact'                 => $method === 'GET'
            ? (get('form') ? $site->enquiry('contact') : $site->page('contact'))
            : $site->notFound(),
        'message'                 => $method === 'GET' ? $site->enquiry('contact') : $site->notFound(),
        'customize'               => $method === 'GET' ? $site->enquiry('custom') : $site->notFound(),
        'terms', 'privacy'        => $site->policy($path),
        'design'                  => $site->page('why-us'),
        default                   => $site->notFound(),
    };
} catch (Throwable $e) {
    error_log('unhandled: ' . $e->getMessage() . ' at ' . $e->getFile() . ':' . $e->getLine());
    if (!empty($GLOBALS['nah']['config']['debug'])) {
        http_response_code(500);
        echo '<pre style="padding:2rem;font:13px/1.6 ui-monospace,monospace;white-space:pre-wrap">'
            . e($e->getMessage()) . "\n\n" . e($e->getTraceAsString()) . '</pre>';
        return;
    }
    http_response_code(500);
    echo 'Something went wrong. Please try again.';
}
