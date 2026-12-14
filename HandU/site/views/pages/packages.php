<?php
/**
 * The package catalogue.
 *
 * Mirrors src/pages/packages.js: a screen header, the type tabs, then the list.
 * The card is the horizontal shape the design settled on — photograph on the
 * left third, then name, the four inclusion pills and the price — so the class
 * names are the stylesheet's own: .package-card > .card-image / .card-body.
 *
 * @var array  $packages
 * @var string $type
 * @var array  $types
 * @var array  $counts
 */
$type = ($type ?? '') === '' ? 'All' : $type;
// The tabs come from the journeys the agency sells; the two defaults only
// matter before the database has been read.
$types = $types ?? ['All', 'Umrah', 'Hajj'];
$counts = $counts ?? [];
$headline = $type === 'All' ? 'Our Packages' : ($type . ' Packages');
// The one-line description is the agency's own, written on the Journeys screen,
// so a new destination explains itself instead of falling back to Umrah's words.
$blurb = $type === 'All'
    ? (string)setting('packages_lede', 'Choose from our carefully designed packages for a blessed journey.')
    : App\Data\Journeys::blurbFor($type);
?>
<?php /* Wide screens get the catalogue tree: a filter rail and a three-up grid.
         Below 960px only the phone tree is shown. */ ?>
<div class="desk-only">
  <?= App\Support\View::render('desktop/packages', get_defined_vars()) ?>
</div>
<div class="phone-only">
<div class="screen">
  <header class="screen-head catalog-head">
    <div class="title-row">
      <?= iconButton('ChevronLeft', 'Back', ['href' => url('home'), 'size' => 26]) ?>
      <h1><?= e($headline) ?></h1>
    </div>
    <p><?= e($blurb) ?></p>
  </header>

  <?php /* The type filter is the design system's segmented control: a form of
           links styled as .segments-1 buttons, so it works without JavaScript
           and keeps the pressed state in the markup. */ ?>
  <div class="catalog-tools">
    <nav class="segments segments-1" aria-label="Package type">
      <?php foreach ($types as $name): ?>
      <a href="<?= e(url($name === 'All' ? 'packages' : 'packages?type=' . urlencode($name))) ?>"
         aria-pressed="<?= $name === $type ? 'true' : 'false' ?>"
         <?= $name === $type ? 'aria-current="page"' : '' ?>><?= e($name) ?></a>
      <?php endforeach ?>
    </nav>
  </div>

  <div class="screen-scroll package-results inset-screen">
    <span class="sr-only" role="status"><?= count($packages) ?> packages</span>

    <?php if ($packages === []): ?>
    <div class="empty-state">
      <?= icon('Search', 32) ?>
      <h2>No packages here yet</h2>
      <p>Please call us and we will put a journey together for your group.</p>
      <?= button('All packages', ['href' => url('packages')]) ?>
    </div>
    <?php else: ?>
    <div class="package-list">
      <?php foreach ($packages as $package):
          // The controller attaches the next open departure to each row.
          $next = $package['next_date'] ?? null;
          $seats = $next ? (int)$next['seats_left'] : 0;
          $soldOut = $next && $seats < 1;
          $href = url('package/' . $package['slug'])
                . ($next ? '?date=' . urlencode($next['depart_date']) : '');
      ?>
      <article class="package-card surface surface-1" data-reveal>
        <a class="card-image" href="<?= e($href) ?>" tabindex="-1" aria-hidden="true">
          <?= photo($package['cover_image'], $package['name'], true) ?>
          <span class="card-nights"><?= (int)$package['days'] ?> days</span>
        </a>

        <div class="card-body">
          <a class="card-head" href="<?= e($href) ?>">
            <?php if ($soldOut): ?>
            <span class="upcoming">Fully booked</span>
            <?php endif ?>
            <h2><?= e($package['name']) ?></h2>
            <p class="card-route"><?= e($package['stars']) ?>★ hotels<i></i><?= e($package['trip_type']) ?></p>
          </a>

          <div class="included-icons">
            <?php foreach (App\Data\Packages::includes((int)$package['id']) as $include): ?>
            <div>
              <span><?= icon($include['icon'], 21) ?></span>
              <span><?= e($include['label']) ?></span>
            </div>
            <?php endforeach ?>
          </div>

          <div class="card-foot">
            <span class="card-price">
              <?= e(App\Support\Money::sarAsLkr((int)$package['price_sar'])) ?>
              <small>per person</small>
            </span>
            <a class="card-go" href="<?= e($href) ?>"
               aria-label="<?= e('View ' . $package['name']) ?>"><?= icon('ArrowRight', 17) ?></a>
          </div>
        </div>
      </article>
      <?php endforeach ?>
    </div>
    <?php endif ?>

    <p class="caption mt-4">Prices are per adult travelling as part of a group. Hajj dates are subject to official announcements.</p>
  </div>
</div>
</div>
