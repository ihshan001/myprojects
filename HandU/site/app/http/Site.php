<?php
/**
 * Public routes.
 *
 * Each action gathers data through app/data, then hands it to a view. No SQL
 * here, no HTML here — this is the seam between the two.
 */

declare(strict_types=1);

namespace App\Http;

use App\Data\Content;
use App\Data\Enquiries;
use App\Data\Packages;
use App\Support\Media;
use App\Support\Money;
use App\Support\Settings;
use App\Support\View;

final class Site
{
    /** The landing splash. */
    public function splash(): void
    {
        View::page('pages/splash', [
            'title' => setting('default_title'),
            'description' => setting('default_description'),
            'bodyClass' => 'is-splash',
        ]);
    }

    public function home(): void
    {
        View::page('pages/home', [
            'title' => setting('default_title'),
            'description' => setting('default_description'),
            'canonical' => url('home'),
            'nextDeparture' => Packages::nextDeparture('Umrah') ?? Packages::nextDeparture(),
            'packages' => Packages::all(),
            // Featured cards name their month and date, so they carry the same
            // next departure the catalogue attaches — one query shape, reused.
            'featured' => array_map(function (array $package): array {
                $package['next_date'] = Packages::departures((int)$package['id'])[0] ?? null;
                return $package;
            }, Packages::featured(3)),
            'gallery' => Content::homeGallery(6),
            'faqs' => Content::homeFaqs(5),
            'credentials' => Content::credentials(),
            'reasons' => Content::reasons(),
            'howSteps' => Content::howSteps(),
            'reviews' => Content::reviews(),
        ]);
    }

    public function packages(): void
    {
        $type = $_GET['type'] ?? '';
        $type = in_array($type, ['Umrah', 'Hajj'], true) ? $type : '';
        $list = $type === '' ? Packages::all() : Packages::byType($type);

        // Attach the next available departure so each card can show a real date.
        $decorated = array_map(function (array $package): array {
            $dates = Packages::departures((int)$package['id']);
            $package['next_date'] = $dates[0] ?? null;
            $package['date_count'] = count($dates);
            return $package;
        }, $list);

        // Read once: the tabs, and how many packages sit behind each.
        $journeyNames = \App\Data\Journeys::names(true) ?: ['Umrah'];
        $tabCounts = ['All' => count(Packages::all())];
        foreach ($journeyNames as $journeyName) {
            $tabCounts[$journeyName] = count(Packages::byType($journeyName));
        }

        View::page('pages/packages', [
            'title' => $type === '' ? 'Our Packages' : $type . ' Packages',
            'description' => 'Compare group departures, prices and inclusions for '
                . ($type === '' ? 'every journey we sell' : $type) . ' from Sri Lanka.',
            'canonical' => url('packages' . ($type !== '' ? '?type=' . $type : '')),
            'packages' => $decorated,
            'type' => $type,
            // The tabs are whatever the agency sells, read from the journeys
            // table — a third destination appears here by itself. Counts come
            // from the packages, so "Umrah (4)" is a fact, not a guess.
            'counts' => $tabCounts,
            'types' => array_merge(['All'], $journeyNames),
        ]);
    }

    public function package(string $slug): void
    {
        $package = Packages::findBySlug($slug);
        if (!$package || (int)$package['is_published'] !== 1) {
            $this->notFound();
            return;
        }

        $dates = Packages::departures((int)$package['id'], false);

        View::page('pages/package', [
            'title' => $package['name'] . ' — ' . Money::sarAsLkr((int)$package['price_sar']),
            'description' => excerpt($package['description'], 155),
            'canonical' => url('package/' . $package['slug']),
            'ogImage' => Media::url($package['cover_image']),
            'package' => $package,
            'dates' => $dates,
            'includes' => Packages::includes((int)$package['id']),
            'hotels' => Packages::hotels((int)$package['id']),
            'related' => array_slice(array_values(array_filter(
                Packages::byType($package['trip_type']),
                fn($p) => $p['id'] !== $package['id']
            )), 0, 3),
        ]);
    }

    public function departures(): void
    {
        $type = $_GET['type'] ?? '';
        $type = in_array($type, ['Umrah', 'Hajj'], true) ? $type : 'All';

        $rows = Packages::allUpcoming(60);
        if ($type !== 'All') {
            $rows = array_values(array_filter(
                $rows,
                fn(array $row): bool => ($row['trip_type'] ?? '') === $type
            ));
        }

        View::page('pages/departures', [
            'title' => $type === 'All' ? 'Group Departures' : $type . ' Group Departures',
            'description' => 'Upcoming group departures to Makkah and Madinah, with the number of places remaining.',
            'canonical' => url('departures' . ($type !== 'All' ? '?type=' . $type : '')),
            'departures' => $rows,
            'type' => $type,
        ]);
    }

    public function booking(): void
    {
        $slug = $_GET['package'] ?? '';
        $package = $slug !== '' ? Packages::findBySlug($slug) : null;
        $packages = Packages::all();

        if (!$package) {
            $this->packages();
            return;
        }

        $dates = Packages::departures((int)$package['id'], false);

        View::page('pages/booking', [
            'title' => 'Book ' . $package['name'],
            'description' => 'Request seats on ' . $package['name'] . '. No payment is taken online.',
            'package' => $package,
            'packages' => $packages,
            'dates' => $dates,
            'tiers' => Packages::tiers(),
            'rooms' => Packages::rooms(),
            'payments' => Packages::payments(),
            'ageGroups' => Packages::ageGroups(),
            // The first open departure is preselected; the rate is read from
            // settings so the live estimate matches the server's arithmetic.
            'selectedDate' => (string)($dates[0]['id'] ?? ''),
            'rate' => (int)setting('rate_lkr', '92'),
            'old' => $_SESSION['form_old'] ?? [],
            'errors' => $_SESSION['form_errors'] ?? [],
        ]);
        unset($_SESSION['form_old'], $_SESSION['form_errors']);
    }

    /** POST target for every public form. */
    public function submit(): void
    {
        if (!is_post()) {
            redirect('/packages');
        }
        csrf_check();

        $kind = post('kind', 'booking');

        if (!rate_limit('submit:' . client_ip(), 8, 600)) {
            http_response_code(429);
            View::page('pages/error', [
                'title' => 'Too many requests',
                'description' => '',
                'heading' => 'Please wait a moment',
                'message' => 'Several requests have been sent from this connection in a short time. Please try again in a few minutes, or call the office.',
                'bodyClass' => '',
            ]);
            return;
        }

        // A double submit returns the original reference rather than duplicating.
        $idempotency = post('idempotency_key');
        if ($idempotency !== '' && ($existing = Enquiries::findByIdempotency($idempotency))) {
            redirect('/thanks?ref=' . urlencode($existing['reference']));
        }

        if ($kind === 'booking') {
            $result = Enquiries::createBooking([
                'package_id' => int_post('package_id'),
                'package_date_id' => int_post('package_date_id'),
                'party' => [
                    'adults' => int_post('adults'),
                    'children' => int_post('children'),
                    'infants' => int_post('infants'),
                ],
                // The form draws the tier as radio cards posting `tier_id`
                // (ids are unique), so the posted id is resolved to its name
                // here; the pricing code works in names.
                'tier' => (function (): string {
                    $id = int_post('tier_id');
                    if ($id > 0) {
                        foreach (Packages::tiers() as $tier) {
                            if ((int)$tier['id'] === $id) {
                                return (string)$tier['name'];
                            }
                        }
                    }
                    return post('tier');
                })(),
                'room' => post('room'),
                'payment' => post('payment'),
                'name' => post('name'),
                'phone' => post('phone'),
                'email' => post('email'),
                'notes' => post('notes'),
                'idempotency_key' => $idempotency,
            ]);
        } else {
            $result = Enquiries::createMessage([
                'kind' => $kind,
                'name' => post('name'),
                'phone' => post('phone'),
                'email' => post('email'),
                'notes' => post('notes'),
                'trip' => post('trip'),
                'month' => post('month'),
                'origin' => post('origin'),
                'travelers' => post('travelers'),
                'hotel' => post('hotel'),
                'idempotency_key' => $idempotency,
            ]);
        }

        if (!$result['ok']) {
            // Re-show the form with the message, never a redirect that loses it.
            $this->showFormError($kind, $result['error'] ?? 'Something went wrong.');
            return;
        }

        Notifications::newEnquiry((int)$result['enquiryId']);
        redirect('/thanks?ref=' . urlencode($result['reference']));
    }

    private function showFormError(string $kind, string $message): void
    {
        http_response_code(422);
        if ($kind === 'booking') {
            $package = Packages::find(int_post('package_id'));
            View::page('pages/booking', [
                'title' => 'Book ' . ($package['name'] ?? 'a journey'),
                'description' => '',
                'package' => $package,
                'packages' => Packages::all(),
                'dates' => $package ? Packages::departures((int)$package['id'], false) : [],
                'tiers' => Packages::tiers(),
                'rooms' => Packages::rooms(),
                'payments' => Packages::payments(),
                'ageGroups' => Packages::ageGroups(),
                // The view reads $errors (the guest path reads $error too); both
                // are passed so a refusal is shown, not silently re-rendered.
                'error' => $message,
                'errors' => [$message],
                'old' => $_POST,
                // The form re-renders the date the guest chose and the rate it
                // quoted, or the second attempt would lose both and read as a
                // different form. Without these the template warns on null.
                'selectedDate' => (string)int_post('package_date_id'),
                'rate' => (int)setting('rate_lkr', '92'),
            ]);
            return;
        }
        View::page('pages/enquiry', [
            'title' => $kind === 'custom' ? 'Customize Your Trip' : 'Send a Message',
            'description' => '',
            'kind' => $kind,
            'error' => $message,
            'old' => $_POST,
        ]);
    }

    /**
     * Retry the alerts the site still owes somebody.
     *
     * Safe to call as often as you like: only rows still queued or failed are
     * tried, and a booking exists in the database whether or not this ever runs.
     */
    public function cronAlerts(): void
    {
        $secret = (string)setting('cron_key', '');
        header('Content-Type: text/plain; charset=utf-8');
        if ($secret !== '' && !hash_equals($secret, (string)get('key'))) {
            http_response_code(403);
            echo "Forbidden\n";
            return;
        }

        $sent = \App\Http\Alerts::retryQueued(20);
        $summary = \App\Http\Alerts::summary();
        printf(
            "alerts: %d sent now · %d still queued · %d failed · %d sent all time\n",
            $sent,
            $summary['queued'],
            $summary['failed'],
            $summary['sent']
        );
    }

    public function thanks(): void
    {
        $reference = preg_replace('/[^A-Z0-9\-]/', '', strtoupper(get('ref')));
        $enquiry = $reference !== ''
            ? row('SELECT * FROM enquiries WHERE reference = ?', [$reference])
            : null;

        View::page('pages/thanks', [
            'title' => 'Thank you',
            'description' => '',
            'enquiry' => $enquiry,
        ]);
    }

    public function page(string $slug): void
    {
        $pageMeta = Content::page($slug);
        if (!$pageMeta) {
            $this->notFound();
            return;
        }

        View::page('pages/' . $slug, [
            'title' => ($pageMeta['meta_title'] ?: $pageMeta['title']) . ' — ' . setting('company_name'),
            'description' => $pageMeta['meta_description'] ?: excerpt($pageMeta['intro'], 155),
            'canonical' => url($slug),
            'pageMeta' => $pageMeta,
            'benefits' => Content::benefits(),
            'faqs' => Content::faqs(),
            'gallery' => Content::gallery(),
            'categories' => Content::galleryCategories(),
        ]);
    }

    public function policy(string $name): void
    {
        $policy = Content::policy($name);
        if (!$policy) {
            $this->notFound();
            return;
        }
        View::page('pages/policy', [
            'title' => $policy['title'] . ' — ' . setting('company_name'),
            'description' => $policy['intro'],
            'canonical' => url($name),
            'policy' => $policy,
        ]);
    }

    public function enquiry(string $kind = 'contact'): void
    {
        View::page('pages/enquiry', [
            'title' => $kind === 'custom' ? 'Customize Your Trip' : 'Send a Message',
            'description' => $kind === 'custom'
                ? 'Tell us your dates, group and preferences and we will design the journey around you.'
                : 'A question about visas, hotels or a group booking? Write to us.',
            'canonical' => url($kind === 'custom' ? 'customize' : 'message'),
            'kind' => $kind,
            // Errors and values survive a failed POST so the visitor does not
            // retype the form; they are read and cleared here.
            'error' => (string)($_SESSION['form_error'] ?? ''),
            'old' => $_SESSION['form_old'] ?? [],
        ]);
        unset($_SESSION['form_error'], $_SESSION['form_old']);
    }

    public function menu(): void
    {
        View::page('pages/menu', [
            'title' => 'Navigation — ' . setting('company_name'),
            'description' => '',
            'bodyClass' => 'is-sheet',
        ]);
    }

    public function gallery(): void
    {
        $category = get('category', 'Makkah');
        $categories = Content::galleryCategories();
        if (!in_array($category, $categories, true)) {
            $category = $categories[0] ?? 'Makkah';
        }
        View::page('pages/gallery', [
            'title' => 'Gallery — ' . setting('company_name'),
            'description' => 'Photographs from our groups in Makkah and Madinah.',
            'canonical' => url('gallery'),
            'category' => $category,
            'categories' => $categories,
            'items' => Content::gallery($category),
            'pageMeta' => Content::page('gallery') ?? [],
        ]);
    }

    public function sitemap(): void
    {
        header('Content-Type: application/xml; charset=utf-8');
        $urls = ['home', 'packages', 'departures', 'about', 'why-us', 'gallery', 'faqs', 'contact', 'customize', 'terms', 'privacy'];
        echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
        echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
        foreach (Packages::all() as $package) {
            $urls[] = 'package/' . $package['slug'];
        }
        foreach ($urls as $path) {
            echo '  <url><loc>' . e($this->absolute($path)) . '</loc></url>' . "\n";
        }
        echo '</urlset>';
    }

    public function robots(): void
    {
        header('Content-Type: text/plain; charset=utf-8');
        echo "User-agent: *\n";
        echo "Disallow: /admin\n";
        echo "Disallow: /install\n";
        echo "Sitemap: " . $this->absolute('sitemap.xml') . "\n";
    }

    public function health(): void
    {
        $checks = Health::run();
        View::page('pages/health', [
            'title' => 'System health',
            'description' => '',
            'checks' => $checks,
            'ok' => Health::allPassed($checks),
        ]);
    }

    public function notFound(): void
    {
        http_response_code(404);
        View::page('pages/not-found', [
            'title' => 'Page not found — ' . setting('company_name'),
            'description' => '',
            'bodyClass' => '',
        ]);
    }

    private function absolute(string $path): string
    {
        $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
        return $scheme . '://' . $host . url($path);
    }
}
