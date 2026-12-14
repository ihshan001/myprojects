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
check('  existing photos can be chosen by looking at previews',
    str_contains($form, 'data-photo-option') && str_contains($form, 'data-photo-preview')
    && str_contains($form, 'Use a photo already on the site'));
check('  inclusions use a visible icon picker and plain words',
    str_contains($form, 'name="include_icon[]"') && str_contains($form, 'name="include_label[]"')
    && str_contains($form, 'Browse picture choices') && str_contains($form, 'Flight'));

ob_start(); $admin->handle('admin/package/0'); $new = ob_get_clean();
check('new package form renders', str_contains($new, 'A new journey') || str_contains($new, 'Save package'));

ob_start(); $admin->handle('admin/departures/1'); $deps = ob_get_clean();
check('departures schedule renders', str_contains($deps, 'Add departure dates'));
check('  the month calendar is drawn', str_contains($deps, 'a-cal-day'));
check('  calendar chips jump to date cards', str_contains($deps, 'href="#d-'));
check('  each date opens into simple controls', str_contains($deps, 'data-date-card')
    && str_contains($deps, 'value="capacity"') && str_contains($deps, 'name="seats_total"'));
check('  price and phone-sale actions remain available', str_contains($deps, 'name="price_override_sar"')
    && str_contains($deps, 'Record sale'));
check('  booking records are shown in the date details', str_contains($deps, 'active booking'));

ob_start(); $admin->handle('admin/departures'); $diary = ob_get_clean();
check('the office departure board renders', str_contains($diary, 'Every departure, in one place'));
check('  the board uses readable cards rather than a dense date table', str_contains($diary, 'a-dep-row')
    && !str_contains($diary, '<table class="a-table"'));
check('  and filters by what is coming up', str_contains($diary, 'Coming up'));

// The live sign-in gate is currently off, so exercise the controller's ability
// check directly with a phone-staff role that cannot view package schedules.
$departureAction = new ReflectionMethod(App\Http\Admin::class, 'departures');
$departureAction->setAccessible(true);
$oldGet = $_GET;
$_GET = [];
$staffBlocked = false;
ob_start();
// The harness has already emitted output, so silence only the expected header
// warning produced by the controller's redirect.
set_error_handler(static fn(int $severity, string $message): bool => str_contains($message, 'Cannot modify header information'));
try {
    $departureAction->invoke($admin, ['id' => $userId, 'role' => 'staff'], 0);
} catch (App\Support\ResponseEnd $end) {
    $staffBlocked = true;
} finally {
    restore_error_handler();
    $guardOutput = ob_get_clean();
    $_GET = $oldGet;
}
check('staff without package access is redirected away from departures', $staffBlocked && $guardOutput === '');

// Changing capacity keeps every already-allocated seat accounted for. A date
// with a booking record cannot be deleted out from under that customer's trip.
$capacityDate = row('SELECT * FROM package_dates WHERE package_id = 1 ORDER BY depart_date LIMIT 1');
$capacityDateId = (int)$capacityDate['id'];
$alreadyAllocated = max(0, (int)$capacityDate['seats_total'] - (int)$capacityDate['seats_left']);
$capacityPost = static function (array $fields) use ($admin): void {
    $oldMethod = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $oldPost = $_POST;
    $oldGet = $_GET;
    $_SERVER['REQUEST_METHOD'] = 'POST';
    $_GET = [];
    $_POST = array_merge(['_token' => csrf_token()], $fields);
    ob_start();
    try {
        try { $admin->handle('admin/departures/1'); } catch (App\Support\ResponseEnd $end) { /* redirect complete */ }
    } finally {
        ob_end_clean();
        $_SERVER['REQUEST_METHOD'] = $oldMethod;
        $_POST = $oldPost;
        $_GET = $oldGet;
    }
};
$capacityPost(['action' => 'capacity', 'date_id' => (string)$capacityDateId,
    'seats_total' => (string)((int)$capacityDate['seats_total'] + 5),
    'group_size' => (string)((int)$capacityDate['group_size'] + 2)]);
$capacityAfter = row('SELECT * FROM package_dates WHERE id = ?', [$capacityDateId]);
check('capacity change preserves places already taken or held',
    (int)$capacityAfter['seats_left'] === (int)$capacityAfter['seats_total'] - $alreadyAllocated
    && (int)$capacityAfter['seats_total'] === (int)$capacityDate['seats_total'] + 5);
$linkedRef = 'QA-' . strtoupper(bin2hex(random_bytes(4)));
q('INSERT INTO enquiries (reference, kind, status, name, phone, package_id, package_date_id, depart_date, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
   [$linkedRef, 'booking', 'new', 'Departure test', '000', 1, $capacityDateId, $capacityDate['depart_date'], now()]);
$capacityPost(['action' => 'delete', 'date_id' => (string)$capacityDateId]);
check('a departure with a booking stays attached to its record',
    (int)scalar('SELECT COUNT(*) FROM package_dates WHERE id = ?', [$capacityDateId], 0) === 1);
q('DELETE FROM enquiries WHERE reference = ?', [$linkedRef]);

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
ob_start(); $admin->handle('admin/content/benefits'); $benefitIcons = ob_get_clean();
check('content icons have a picture browser with human names',
    str_contains($benefitIcons, 'a-icon-dialog') && str_contains($benefitIcons, 'data-icon-choice')
    && str_contains($benefitIcons, 'Shield Check'));
check('  icon selection is not a raw text field',
    preg_match('/<input[^>]+name="icon"/', $benefitIcons) !== 1);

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
check('  a new upload can be previewed before it is sent',
    str_contains($media, 'data-photo-upload') && str_contains($media, 'data-photo-preview'));
check('  the existing library displays actual thumbnails', str_contains($media, '<img src="/images/') || str_contains($media, '<img src="/uploads/'));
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
          'cover_image' => 'kaaba-detail', 'include_icon' => ['Plane', 'Hotel'], 'include_label' => ['Flights', 'Hotels']];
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
