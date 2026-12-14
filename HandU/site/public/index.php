<?php
/**
 * Front controller.
 *
 * The only public entry point. Every URL is resolved here so that the site
 * works the same on a plain cPanel host without mod_rewrite tricks beyond the
 * one .htaccess rule.
 *
 * If the installer has not run, everything redirects to /install.
 *
 * The request is wrapped in a function so that it can be served more than once
 * from a single process: an embedded SAPI (tools/php-dev-server.cjs) requires
 * this file once per process. Under Apache nothing changes — the bottom of the
 * file calls it straight away.
 */

declare(strict_types=1);

/** Has the installer run (or is this the showroom's seeded database)? */
function nah_installed(): bool
{
    $root = dirname(__DIR__);
    return is_file($root . '/config.local.php') || is_file($root . '/storage/demo.sqlite');
}

/** Send an uninstalled visitor to the wizard. */
function nah_redirect_to_installer(): void
{
    $prefix = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
    if (!str_contains($_SERVER['SCRIPT_NAME'] ?? '', '/install/')) {
        header('Location: ' . $prefix . '/install/index.php');
        exit;
    }
}

/** Resolve the current request and render it. */
function nah_dispatch(): void
{
    $root = dirname(__DIR__);

    // Once, not every time: this file declares the helper functions, and a
    // second include would be a fatal redeclaration.
    require_once $root . '/app/bootstrap.php';

    $path = \App\Support\SiteRoutes::path();
    $method = request_method();

    try {
        // The installer is served from its own folder but routed here for parity.
        if (str_starts_with($path, 'install')) {
            (new \App\Http\Install())->handle($path);
            return;
        }

        // Admin area. Login and logout are handled before the guard, and exist
        // only while the gate is on — with it off there is nothing to sign in to.
        if ($path === 'admin/login' && \App\Data\Users::gated()) {
            (new \App\Http\Auth())->login();
            return;
        }
        if ($path === 'admin/logout' && \App\Data\Users::gated()) {
            (new \App\Http\Auth())->logout();
            return;
        }
        if (str_starts_with($path, 'admin')) {
            (new \App\Http\Admin())->handle($path);
            return;
        }

        // JSON API.
        if (str_starts_with($path, 'api/')) {
            (new \App\Http\Api())->handle(substr($path, 4), $method);
            return;
        }

        // Machine files.
        if (in_array($path, ['sitemap.xml', 'robots.txt', 'health'], true)) {
            $site = new \App\Http\Site();
            match ($path) {
                'sitemap.xml' => $site->sitemap(),
                'robots.txt'  => $site->robots(),
                'health'      => $site->health(),
            };
            return;
        }

        // Public pages.
        $site = new \App\Http\Site();

        // Both are POST targets for the booking form: /submit for the shared
        // handler, /book/{slug} because that is the action the form renders.
        if ($method === 'POST' && ($path === 'submit' || preg_match('#^book/[a-z0-9\-]+$#', $path))) {
            $site->submit();
            return;
        }

        // Retry the alert queue. Point cron at this path with the key from
        // Settings → How bookings reach you. It is a route rather than a loose
        // script so it behaves the same under Apache, nginx and the wasm host.
        if ($path === 'cron-alerts') {
            $site->cronAlerts();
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
    } catch (\App\Support\ResponseEnd $end) {
        // A redirect or a JSON reply; the headers and body are already set.
        return;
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
}

// Apache: the request starts here. An embedded SAPI requires this file once per
// process and calls nah_dispatch() itself.
if (PHP_SAPI !== 'embed') {
    if (!nah_installed()) {
        nah_redirect_to_installer();
    }
    nah_dispatch();
}
