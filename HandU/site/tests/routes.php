<?php
/**
 * Route smoke test: every public page renders without error, and the HTML
 * carries the content Google needs.
 *
 * Run: node tools/php-run.cjs site/tests/routes.php --seed
 */

$failures = 0;
function check(string $label, bool $ok, string $detail = ''): void
{
    global $failures;
    if (!$ok) {
        $failures++;
    }
    printf("  %s %s%s\n", $ok ? 'ok  ' : 'FAIL', $label, $ok || $detail === '' ? '' : ' — ' . $detail);
}

// A minimal request context so url() and redirects behave.
$_SERVER['HTTP_HOST'] = 'example.test';
$_SERVER['HTTPS'] = 'on';
$_SERVER['SCRIPT_NAME'] = '/index.php';
$_SERVER['REQUEST_METHOD'] = 'GET';

$site = new App\Http\Site();

echo "Public routes\n";

// Home.
ob_start();
$site->home();
$home = ob_get_clean();
check('home renders', strlen($home) > 20000, 'only ' . strlen($home) . ' bytes');
check('  content is in the HTML (the old shell was 988 bytes)', strlen($home) > 20000);
check('  package names present', str_contains($home, 'Classic Umrah'));
check('  prices present', str_contains($home, 'LKR 459,908'));
check('  headings present', str_contains($home, 'Closer to Allah'));
check('  motion hooks present', str_contains($home, 'data-reveal') && str_contains($home, 'data-count'));
check('  app frame present', str_contains($home, 'id="app"') && str_contains($home, 'id="main"'));

// Packages list.
$_GET = [];
ob_start(); $site->packages(); $list = ob_get_clean();
check('packages list renders', strlen($list) > 8000);
check('  all seven packages', substr_count($list, 'package-card') === 7, 'found ' . substr_count($list, 'package-card'));

// Filtered list.
$_GET = ['type' => 'Hajj'];
ob_start(); $site->packages(); $hajj = ob_get_clean();
check('Hajj filter renders', substr_count($hajj, 'package-card') === 3, 'found ' . substr_count($hajj, 'package-card'));

// Package detail.
$_GET = [];
ob_start(); $site->package('classic-umrah'); $detail = ob_get_clean();
check('package detail renders', strlen($detail) > 8000);
check('  description present', str_contains($detail, 'balanced stay in the two holy cities'));
check('  departures listed', substr_count($detail, 'trip-rows') >= 2);
check('  booking action present', str_contains($detail, 'screen-actions'));
check('  group note present', str_contains($detail, 'group-note'));
check('  detail photo present', str_contains($detail, 'detail-photo'));

// Unknown package must 404, not fall back to the list.
ob_start(); $site->package('does-not-exist'); $missing = ob_get_clean();
check('unknown package shows not-found', str_contains($missing, 'Page not found'));

// Departures.
ob_start(); $site->departures(); $dep = ob_get_clean();
check('departures page renders', str_contains($dep, 'Group Departures'));
check('  shows real seat counts', preg_match('/\d+ places left/', $dep) === 1);
check('  group lead card present', str_contains($dep, 'group-lead'));
check('  department rows present', substr_count($dep, 'departure-row') > 0);

// Booking form.
$_GET = ['package' => 'classic-umrah'];
ob_start(); $site->booking(); $book = ob_get_clean();
check('booking form renders', str_contains($book, 'Request Seats'));
check('  CSRF token present', str_contains($book, 'name="_token"'));
check('  date choices present', str_contains($book, 'package_date_id'));
check('  tier cards use the design system', str_contains($book, 'class="radio-card"'));
check('  tier extra exposed for the estimate', str_contains($book, 'data-extra='));
check('  traveller steppers present', substr_count($book, 'data-step=') === 6);
check('  consent block present', str_contains($book, 'class="consent"'));
check('  estimate box present', str_contains($book, 'data-estimate'));
check('  live script loaded', str_contains($book, 'assets/booking.js'));

// Content pages. Assert what a reader sees, not how many bytes it took: the
// phone layout is legitimately smaller than the desktop one.
$_GET = [];
ob_start(); $site->page('about'); $html = ob_get_clean();
check('about renders', str_contains($html, 'About Nur Al-Haram'));
check('  opening paragraph present', str_contains($html, 'meaningful Hajj or Umrah journey'));
// The lede is seeded as a fragment that follows "At <company>,", so it has to
// start with a subject or the sentence reads "At X, helps you plan...".
check('  opening sentence reads correctly', str_contains($html, 'At ' . setting('company_name') . ', we '));
check('  photograph present', substr_count($html, '<img') >= 1);
check('  no empty paragraphs', !str_contains($html, '<p></p>'));

ob_start(); $site->page('why-us'); $html = ob_get_clean();
check('why-us renders', str_contains($html, 'Why Choose Us'));
check('  benefit cards present', substr_count($html, 'benefit-card') === 5);

ob_start(); $site->page('faqs'); $html = ob_get_clean();
check('faqs renders', str_contains($html, 'Frequently Asked Questions'));
check('  questions present', substr_count($html, '<details') >= 6, substr_count($html, '<details') . ' questions');

// The contact details page, then the form it links to.
ob_start(); $site->page('contact'); $contactPage = ob_get_clean();
check('contact details render', str_contains($contactPage, 'Chat on WhatsApp'));
check('  office hours from settings', str_contains($contactPage, setting('hours')));
check('  links to the form', str_contains($contactPage, url('message')));

ob_start(); $site->enquiry('contact'); $contact = ob_get_clean();
check('message form renders', str_contains($contact, 'Send Message'));
check('  office hours from settings on the form', str_contains($contact, 'Sat'));

ob_start(); $site->enquiry('custom'); $custom = ob_get_clean();
check('custom trip renders', str_contains($custom, 'Customize Your Trip'));
check('  trip fields present', str_contains($custom, 'name="travelers"'));

// Policies.
// Policies are short documents, so assert on content rather than byte size.
foreach (['terms', 'privacy'] as $name) {
    ob_start(); $site->policy($name); $html = ob_get_clean();
    check($name . ' renders', substr_count($html, 'policy-block') === 6,
        substr_count($html, 'policy-block') . ' sections');
    check('  numbered sections present', str_contains($html, '<h2>1. '));
    check('  real copy, not placeholders', strlen($html) > 3000, strlen($html) . ' bytes');
}

// Gallery with a category.
$_GET = ['category' => 'Madinah'];
ob_start(); $site->gallery(); $gallery = ob_get_clean();
check('gallery renders', str_contains($gallery, 'gallery-grid'));
check('  Madinah filter works', substr_count($gallery, 'gallery-tile') > 0);

// Support pages.
ob_start(); $site->menu(); $menu = ob_get_clean();
check('menu renders', str_contains($menu, 'menu-screen'));
check('  navigation links present', substr_count($menu, '<a href=') >= 11);

ob_start(); $site->splash(); $splash = ob_get_clean();
check('splash renders', str_contains($splash, 'splash-copy'));

ob_start(); $site->notFound(); $nf = ob_get_clean();
check('not-found renders', str_contains($nf, 'Page not found'));

// Thanks, with and without a reference.
$_GET = ['ref' => 'NAH-NOTREAL'];
ob_start(); $site->thanks(); $thanks = ob_get_clean();
check('thanks renders', str_contains($thanks, 'Thank You'));

// Sitemap and robots carry real URLs.
ob_start(); $site->sitemap(); $sitemap = ob_get_clean();
check('sitemap lists package URLs', str_contains($sitemap, 'package/classic-umrah'));
ob_start(); $site->robots(); $robots = ob_get_clean();
check('robots blocks admin', str_contains($robots, 'Disallow: /admin'));

echo "\n" . ($failures === 0 ? "PASS — all public routes render with content\n" : "FAIL — {$failures} problem(s)\n");
exit($failures === 0 ? 0 : 1);
