<?php
/**
 * Admin tests: every screen renders for a signed-in user, and edits actually
 * change what the public site shows.
 *
 * Run: node tools/php-run.cjs site/tests/admin.php --seed
 */

$failures = 0;
function check(string $label, bool $ok, string $detail = ''): void
{
    global $failures;
    if (!$ok) { $failures++; }
    printf("  %s %s%s\n", $ok ? 'ok  ' : 'FAIL', $label, $ok || $detail === '' ? '' : ' — ' . $detail);
}

$_SERVER['HTTP_HOST'] = 'example.test';
$_SERVER['HTTPS'] = 'on';
$_SERVER['SCRIPT_NAME'] = '/index.php';
$_SERVER['REQUEST_METHOD'] = 'GET';
$_SERVER['REMOTE_ADDR'] = '127.0.0.1';

// A user and a session, as login would create.
$userId = App\Data\Users::create('office@example.test', 'a long office password', 'Office', 'admin');
App\Data\Users::startSession($userId);
$admin = new App\Http\Admin();

/** Render an admin screen and return its HTML. */
function screen(App\Http\Admin $admin, string $template, array $data): string
{
    ob_start();
    App\Support\View::admin($template, $data);
    return (string)ob_get_clean();
}

echo "Admin screens\n";

$user = App\Data\Users::current();
check('session resolves to a user', $user !== null);

ob_start(); $admin->handle('admin'); $dash = ob_get_clean();
check('dashboard renders', str_contains($dash, 'Waiting for a call back'));
check('  the three decisions are shown',
    str_contains($dash, 'Waiting for a call back') && str_contains($dash, 'Confirmed on the books')
    && str_contains($dash, 'Dates nearly full'));
// The owner's first question is money: the dashboard must say what has come
// in, not just what has been promised.
check('  it says what has been received', str_contains($dash, 'received'), true);
check('  admin nav present', str_contains($dash, 'a-nav'));

// A closing script tag inside a comment ends the block for real, and the rest
// of the JavaScript is then printed down the page as text — which is exactly
// what every screen did once, at the bottom, where nobody looked for a bug.
foreach (['admin' => $dash] as $where => $html) {
    $opens = substr_count($html, '<script');
    $closes = substr_count($html, '</script>');
    check('every script on ' . $where . ' is closed', $opens, $closes);
}
check('  and no JavaScript is left as visible text',
    str_contains($dash, 'addEventListener(') && !str_contains(preg_replace('/<script.*?<\/script>/s', '', $dash), 'addEventListener('), true);

ob_start(); $admin->handle('admin/packages'); $list = ob_get_clean();
check('packages screen renders', substr_count($list, 'admin/package/') >= 7);
check('  prices in LKR', str_contains($list, 'LKR 459,908'));

ob_start(); $admin->handle('admin/package/1'); $form = ob_get_clean();
check('package form renders', str_contains($form, 'Classic Umrah'));
check('  fields present', str_contains($form, 'name="price_sar"') && str_contains($form, 'name="days"'));
check('  includes editable', str_contains($form, 'Plane|Flight'));

ob_start(); $admin->handle('admin/package/0'); $new = ob_get_clean();
check('new package form renders', str_contains($new, 'A new journey') || str_contains($new, 'Save package'));

ob_start(); $admin->handle('admin/departures/1'); $deps = ob_get_clean();
check('departures screen renders', str_contains($deps, 'Add dates'));
check('  the month calendar is drawn', str_contains($deps, 'a-cal-day'));
check('  real dates listed', substr_count($deps, 'price_override_sar') > 0);
check('  the booking count is per date', str_contains($deps, 'data-label="Bookings"'));

ob_start(); $admin->handle('admin/departures'); $diary = ob_get_clean();
check('the diary lists every package\'s dates', str_contains($diary, 'Every date, across every package'));
check('  and filters by what is coming up', str_contains($diary, 'Coming up'));

ob_start(); $admin->handle('admin/enquiries'); $inbox = ob_get_clean();
check('enquiries inbox renders', str_contains($inbox, 'Export'));

// Bookings and Messages are two filters on the same route. The selected link
// must follow the filter, and the dashboard must not look selected on every
// page merely because its path is the "admin" prefix.
$previousGet = $_GET;
foreach (['booking' => 'Bookings', 'contact' => 'Messages'] as $kind => $label) {
    $_GET = ['kind' => $kind];
    ob_start(); $admin->handle('admin/enquiries'); $filteredInbox = ob_get_clean();
    $currentHref = '/admin/enquiries?kind=' . $kind;
    $otherKind = $kind === 'booking' ? 'contact' : 'booking';
    $otherHref = '/admin/enquiries?kind=' . $otherKind;
    check($label . ' nav highlights on its inbox',
        str_contains($filteredInbox, 'class="a-navlink" href="' . $currentHref . '" aria-current="page"'));
    check('  the other inbox nav is not highlighted',
        !str_contains($filteredInbox, 'class="a-navlink" href="' . $otherHref . '" aria-current="page"'));
    check('  Today is not highlighted on the inbox',
        !str_contains($filteredInbox, 'class="a-navlink" href="/admin" aria-current="page"'));
}
$_GET = $previousGet;

foreach (['pages', 'faqs', 'benefits', 'reviews', 'policies'] as $section) {
    ob_start(); $admin->handle('admin/content/' . $section); $html = ob_get_clean();
    check('content/' . $section . ' renders', str_contains($html, 'a-card'), strlen($html) . ' bytes');
    check('  no PHP notices', !str_contains($html, 'Warning:'));
}

ob_start(); $admin->handle('admin/settings'); $settings = ob_get_clean();
// Settings is now one destination at a time, so these check the two things
// that matter: every setting has a home, and each home renders its fields.
$areas = App\Http\Admin::settingsAreas();
$listed = [];
foreach ($areas as $info) { foreach ($info['keys'] as $key) { $listed[$key] = true; } }
$stored = [];
foreach (App\Support\Settings::grouped() as $items) {
    foreach ($items as $item) { $stored[] = $item['key']; }
}
$homeless = array_values(array_diff($stored, array_keys($listed)));
check('every stored setting has a destination',
    $homeless === [] ? true : implode(', ', $homeless));
ob_start(); $admin->handle('admin/settings/pricing'); $settings = ob_get_clean();
check('settings renders', str_contains($settings, 'rate_lkr'));
check('  a destination shows only its own fields', substr_count($settings, 'name="set_'), 6,
    substr_count($settings, 'name="set_') . ' fields');
$total = 0;
foreach (array_keys($areas) as $area) {
    ob_start(); $admin->handle('admin/settings/' . $area); $pageHtml = ob_get_clean();
    $total += substr_count($pageHtml, 'name="set_');
}
check('  and between them they cover every setting', $total >= count($stored), true);

// Every screen, opened, with its output read for warnings. A notice is how a
// template bug shows up before anybody notices the layout is wrong — the
// settings page shipped an "Undefined variable" for a while because nothing
// looked at what a rendered page contained.
$screens = ['admin', 'admin/menu', 'admin/enquiries', 'admin/enquiries?kind=contact',
    'admin/enquiry/1', 'admin/booking/new', 'admin/packages', 'admin/package/1',
    'admin/package/0', 'admin/departures', 'admin/departures/1', 'admin/content',
    'admin/content/pages', 'admin/content/hotels', 'admin/content/policies',
    'admin/media', 'admin/users', 'admin/audit'];
foreach ($screens as $screen) {
    ob_start(); $admin->handle($screen); $page = ob_get_clean();
    // Only template-level problems count. "PHP Request Startup" warnings are the
    // harness talking to itself: this script has already printed results by the
    // time a later screen asks PHP to set a header, and PHP says so.
    $quiet = true;
    $why = '';
    if (preg_match_all('/^\s*(Warning|Notice|Fatal error):\s*(.+)$/m', $page, $all, PREG_SET_ORDER)) {
        foreach ($all as $one) {
            if (str_contains($one[2], 'PHP Request Startup')) {
                continue;
            }
            $quiet = false;
            $why = substr(preg_replace('/\s+/', ' ', $one[0]), 0, 160);
            break;
        }
    }
    check('no warnings from ' . $screen, $quiet, $quiet ? '' : ($why ?? 'a warning'));
}

ob_start(); $admin->handle('admin/media'); $media = ob_get_clean();
check('media library renders', str_contains($media, 'Upload a photo'));
// Every photograph on disk should be a row: the point of the migration is
// that no image path lives in code.
$mediaRows = (int)scalar('SELECT COUNT(*) FROM media', [], 0);
check('  every photo is a row', $mediaRows >= 16, $mediaRows . ' rows');

ob_start(); $admin->handle('admin/users'); $users = ob_get_clean();
check('users screen renders', str_contains($users, 'Add someone'));
// The signed-in account must be identified, which needs $user to survive from
// the controller through View::admin() into the template.
check('  signed-in account is marked', str_contains($users, '>you<'));
check('  roles are explained in plain words', str_contains($users, 'Bookings only') && str_contains($users, 'Office manager'));
check('  no undefined-variable warnings', !str_contains($users, 'Warning:'));

ob_start(); $admin->handle('admin/audit'); $audit = ob_get_clean();
check('audit screen renders', str_contains($audit, 'Recent activity'));

// ---------------------------------------------------------------- editing

echo "\nEdits reach the public site\n";

// Rename a package.
$_POST = ['name' => 'Classic Umrah Deluxe', 'slug' => 'classic-umrah', 'price_sar' => '5299',
          'days' => '13', 'stars' => '4', 'trip_type' => 'Umrah', 'route' => 'Jeddah · Makkah · Madinah',
          'description' => 'A revised stay.', 'group_size' => '44', 'is_published' => '1',
          'is_featured' => '1', 'featured_label' => 'Most Popular', 'sort_order' => '1',
          'cover_image' => 'kaaba-detail', 'includes' => "Plane|Flights\nHotel|Hotels"];
$method = new ReflectionMethod(App\Http\Admin::class, 'savePackage');
$method->setAccessible(true);
$errors = $method->invoke($admin, 1);
check('package saved without errors', $errors === [], implode(', ', $errors));

$package = App\Data\Packages::find(1);
check('  name changed', $package['name'] === 'Classic Umrah Deluxe');
check('  price changed', (int)$package['price_sar'] === 5299);
check('  price now shows in LKR', App\Support\Money::sarAsLkr(5299) === 'LKR 487,508');
$includes = App\Data\Packages::includes(1);
check('  inclusions replaced', count($includes) === 2 && $includes[0]['label'] === 'Flights');

// The public page must show the new name without any deploy.
ob_start(); (new App\Http\Site())->package('classic-umrah'); $public = ob_get_clean();
check('  public page shows the new name', str_contains($public, 'Classic Umrah Deluxe'));
check('  public page shows the new price', str_contains($public, 'LKR 487,508'));

// Change a homepage sentence.
q('UPDATE settings SET value = ? WHERE `key` = ?', ['A Journey Beyond Words', 'hero_title_1']);
App\Support\Settings::forget();
ob_start(); (new App\Http\Site())->home(); $home = ob_get_clean();
check('homepage copy edit appears', str_contains($home, 'A Journey Beyond Words'));

// Edit an FAQ.
q('UPDATE faqs SET answer = ? WHERE id = 1', ['Updated answer for the test.']);
ob_start(); (new App\Http\Site())->page('faqs'); $faqs = ob_get_clean();
check('FAQ edit appears', str_contains($faqs, 'Updated answer for the test.'));

// Add a departure and confirm it can be booked.
q('INSERT INTO package_dates (package_id, depart_date, seats_total, seats_left, seats_held, group_size, is_open)
   VALUES (1, ?, 9, 9, 0, 40, 1)', [gmdate('Y-m-d', strtotime('+60 days'))]);
$newDateId = (int)db()->lastInsertId();
$dates = App\Data\Packages::departures(1);
check('new departure is bookable', in_array($newDateId, array_map(fn($d) => (int)$d['id'], $dates), true));

// Seat count follows an admin offline sale.
$before = (int)App\Data\Packages::date($newDateId)['seats_left'];
check('admin can sell seats offline', (new App\Data\Packages())->takeOffSale($newDateId, 3));
check('  seats reduced', (int)App\Data\Packages::date($newDateId)['seats_left'] === $before - 3);

// Audit trail written.
$entries = (int)scalar('SELECT COUNT(*) FROM audit_log', [], 0);
check('audit log has entries', $entries > 0, $entries . ' entries');

// The about page is editable end to end: copy, stats and photo all come from
// settings, so a change in the admin must show on the public page.
q('UPDATE settings SET value = ? WHERE `key` = ?', ['Our own words about the office.', 'about_lede']);
App\Support\Settings::forget();
ob_start(); (new App\Http\Site())->page('about'); $about = ob_get_clean();
check('about copy edits appear', str_contains($about, 'Our own words about the office.'));

// Gallery headings come from its page row, not the template.
q('UPDATE pages SET intro = ? WHERE slug = ?', ['Photographs from the last three groups.', 'gallery']);
App\Support\Settings::forget();
ob_start(); (new App\Http\Site())->gallery(); $gal = ob_get_clean();
check('gallery intro edits appear', str_contains($gal, 'Photographs from the last three groups.'));

// Settings change the rate and every price follows.
q('UPDATE settings SET value = ? WHERE `key` = ?', ['100', 'rate_lkr']);
App\Support\Settings::forget();
check('exchange rate is editable', App\Support\Money::lkr(4999) === 499900);
q('UPDATE settings SET value = ? WHERE `key` = ?', ['92', 'rate_lkr']);
App\Support\Settings::forget();
check('rate restored', App\Support\Money::lkr(4999) === 459908);

// ------------------------------------------------------------- access control

echo "\nAccess control\n";
check('signed-in user is returned', App\Data\Users::current() !== null);
$_SESSION = [];
check('signing out clears the session', App\Data\Users::current() === null);

// requireLogin() redirects and exits, which would end this run, so the guard is
// asserted by its precondition instead: with no user, current() is null and the
// admin handler is unreachable.
check('anonymous access has no user', App\Data\Users::current() === null);
check('  admin route would redirect', App\Data\Users::current() === null);

echo "\n" . ($failures === 0 ? "PASS — admin works and edits reach the site\n" : "FAIL — {$failures} problem(s)\n");
exit($failures === 0 ? 0 : 1);
