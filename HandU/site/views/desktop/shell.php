<?php
/**
 * The wide-screen shell: one top bar and one footer, shared by every desktop
 * page.
 *
 * The phone design has no site-wide chrome — each screen carries its own header,
 * and the menu screen is the navigation. A wide page cannot work that way: there
 * is no menu screen to reach, and a reader expects the same bar at the top of
 * every page. So the wide tree gets a real header and footer, built from the same
 * settings and the same navigation list the menu screen uses. Nothing new is
 * introduced here; every link already existed on the phone.
 *
 * @var string $active  the path whose nav link is current, e.g. '/home'
 * @var string $variant 'inline' for a bar inside the page, 'page' for the frame
 */

/** The primary navigation: the menu screen's own list, minus the phone-only entries. */
function deskNav(): array
{
    $nav = [['Home', url('home')]];
    // One tab per journey the agency sells. Hajj and Umrah used to be written
    // here; a third kind of trip gets its own tab without touching this file.
    foreach (App\Data\Journeys::names(true) ?: ['Umrah', 'Hajj'] as $journeyName) {
        $nav[] = [$journeyName, url('packages?type=' . urlencode($journeyName))];
    }
    return array_merge($nav, [
        ['About Us', url('about')],
        ['Why Choose Us', url('why-us')],
        ['Contact', url('contact')],
    ]);
}

/**
 * Is $href the current page?
 *
 * The path must match, and so must the journey type when the link carries one:
 * `?type=Umrah` and `?type=Hajj` are the same path but different pages, and
 * without this all three catalogue links light up at once.
 */
function deskCurrent(string $href, string $active): bool
{
    $path = strtok($href, '?');
    if ($path !== $active) {
        return false;
    }
    parse_str((string)parse_url($href, PHP_URL_QUERY), $query);
    $want = $query['type'] ?? '';
    $have = $_GET['type'] ?? '';
    return (string)$want === (string)$have;
}

function deskHeader(string $active = ''): string
{
    $phone = setting('company_phone');
    $nav = '';
    foreach (deskNav() as [$label, $href]) {
        $current = deskCurrent($href, $active) ? ' aria-current="page"' : '';
        $nav .= '<a href="' . e($href) . '"' . $current . '>' . e($label) . '</a>';
    }

    return '<header class="d-header">'
        . '<a class="d-logo" href="' . e(url('home')) . '">' . logo() . '</a>'
        . '<nav class="d-nav" aria-label="Main navigation">' . $nav . '</nav>'
        . '<div class="d-head-tools">'
        . '<a class="d-call" href="' . e(phoneUrl()) . '">' . icon('Phone', 17) . e($phone) . '</a>'
        . button('Book Your Journey', ['href' => url('packages'), 'after' => 'ArrowRight', 'extra' => 'd-book'])
        . '<a class="d-burger" href="' . e(url('menu')) . '" aria-label="Open navigation">' . icon('Menu', 24) . '</a>'
        . '</div></header>';
}

function deskFooter(): string
{
    $links = [
        'Quick Links' => array_merge(
            [['Home', url('home')]],
            array_map(
                static fn(string $journeyName): array =>
                    [$journeyName . ' Packages', url('packages?type=' . urlencode($journeyName))],
                App\Data\Journeys::names(true) ?: ['Umrah', 'Hajj']
            ),
            [
                ['About Us', url('about')],
                ['Why Choose Us', url('why-us')],
                ['Contact Us', url('contact')],
            ]
        ),
        'Help & Information' => [
            ['FAQs', url('faqs')],
            ['Terms & Conditions', url('terms')],
            ['Gallery', url('gallery')],
            ['Group Departures', url('departures')],
            ['Send a Message', url('message')],
        ],
    ];

    $columns = '';
    foreach ($links as $title => $items) {
        $column = '';
        foreach ($items as [$label, $href]) {
            $column .= '<a href="' . e($href) . '">' . e($label) . '</a>';
        }
        $columns .= '<div class="d-foot-col"><h2>' . e($title) . '</h2>' . $column . '</div>';
    }

    $year = date('Y');

    return '<footer class="d-footer"><div class="d-footer-grid">'
        . '<div class="d-foot-brand">'
        . '<a href="' . e(url('home')) . '">' . logo('night') . '</a>'
        . '<p>' . e(setting('footer_blurb', 'Trusted Hajj & Umrah services for a spiritual journey of a lifetime.')) . '</p>'
        . '<div class="d-social">'
        . '<a href="' . e(chatUrl()) . '" target="_blank" rel="noreferrer" aria-label="WhatsApp">' . icon('WhatsApp', 19) . '</a>'
        . '<a href="' . e(url('gallery')) . '" aria-label="Gallery">' . icon('Images', 19) . '</a>'
        . '<a href="' . e(url('contact')) . '" aria-label="Contact">' . icon('Mail', 19) . '</a>'
        . '</div></div>'
        . $columns
        . '<div class="d-foot-col"><h2>Contact Us</h2>'
        . '<a href="' . e(phoneUrl()) . '">' . icon('Phone', 16) . e(setting('company_phone')) . '</a>'
        . '<a href="mailto:' . e(setting('company_email')) . '">' . icon('Mail', 16) . e(setting('company_email')) . '</a>'
        . '<span>' . icon('MapPin', 16) . e(setting('company_address')) . '</span>'
        . '<a href="' . e(chatUrl()) . '" target="_blank" rel="noreferrer">' . icon('WhatsApp', 16) . 'Chat on WhatsApp</a>'
        . '</div></div>'
        . '<div class="d-foot-base"><span>© ' . e($year) . ' ' . e(setting('company_name')) . '. All rights reserved.</span>'
        . '<span class="d-motto">' . icon('MoonStar', 15) . e(setting('footer_motto', 'A journey closer to Allah')) . '</span>'
        . '</div></footer>';
}
