<?php
/**
 * The package catalogue, wide screens.
 *
 * src/site/catalog.js: an eyebrow and title, the type tabs, then a two-column
 * body — a sticky filter rail on the left and the results on the right. The
 * reference's cards are the phone card's content in a different shape, so the
 * card here is the same `.package-card` the phone tree uses, laid out three to a
 * row instead of one.
 *
 * Every filter is a plain link or a GET form: the catalogue has to work without
 * JavaScript, and a filter that only exists in a script is not a filter.
 *
 * @var array  $packages  each with next_date attached
 * @var string $type      '', 'Umrah' or 'Hajj'
 * @var array  $counts
 */
require_once __DIR__ . '/shell.php';

// The phone template normalises an empty type to 'All' before this runs.
$type = ($type ?? '') === 'All' ? '' : ($type ?? '');
$headline = $type === '' ? 'Our Packages' : $type . ' Packages';
$blurb = $type === ''
    ? 'Carefully designed journeys for a blessed visit to the two holy cities.'
    : App\Data\Journeys::blurbFor($type);
// The tabs are whatever the agency sells, the same list the phone tree uses.
$typeTabs = $types ?? array_merge(['All'], App\Data\Journeys::names(true) ?: ['Umrah', 'Hajj']);

/** The next open departure of a row, or null. */
$nextOf = static fn(array $package) => $package['next_date'] ?? null;
?>

<div class="d-page desk-page">
  <?= deskHeader(url('packages')) ?>

  <div class="d-listing">
    <div class="d-listing-head">
      <div>
        <p class="d-eyebrow"><span></span>Our Journeys</p>
        <h1><?= e($headline) ?></h1>
        <p><?= e($blurb) ?></p>
      </div>
      <a class="d-listing-link" href="<?= e(url('message')) ?>">
        <?= icon('ClipboardPenLine', 16) ?>Customize your trip</a>
    </div>

    <?php /* The type tabs. Nav links, so the current type is in the URL. */ ?>
    <nav class="d-tabs" aria-label="Package type">
      <?php foreach ($typeTabs as $tab): ?>
      <a href="<?= e(url($tab === 'All' ? 'packages' : 'packages?type=' . urlencode($tab))) ?>"
         <?= ($tab === 'All' ? $type === '' : $type === $tab) ? 'aria-current="page"' : '' ?>><?= e($tab) ?></a>
      <?php endforeach ?>
    </nav>
  </div>

  <div class="d-listing-body">
    <aside class="desk-filters" aria-label="Filter packages">
      <div class="d-filter-head">
        <h2>Filter Journey</h2>
        <a class="d-result-note" href="<?= e(url('packages')) ?>">Reset</a>
      </div>

      <form method="get" action="<?= e(url('packages')) ?>" style="display:grid;gap:16px">
        <?php if ($type !== ''): ?><input type="hidden" name="type" value="<?= e($type) ?>"><?php endif ?>

        <label class="d-filter-field">Search
          <span class="d-input"><?= icon('Search', 17) ?><input type="search" name="q" placeholder="Search packages…"></span>
        </label>

        <label class="d-filter-field">Departure month
          <span class="d-input"><?= icon('CalendarDays', 17) ?>
            <select name="month">
              <option value="">Any month</option>
              <?php foreach (array_unique(array_map(static fn($p) => $p['next_date'] ? substr($p['next_date']['depart_date'], 0, 7) : '', $packages)) as $month): ?>
              <?php if ($month === ''): continue; endif ?>
              <option value="<?= e($month) ?>"><?= e(monthLabel($month . '-01')) ?></option>
              <?php endforeach ?>
            </select></span>
        </label>

        <label class="d-filter-field">Duration
          <span class="d-input"><?= icon('Clock', 17) ?>
            <select name="days">
              <option value="">Any duration</option>
              <option value="short">Up to 10 days</option>
              <option value="medium">11 to 15 days</option>
              <option value="long">16 days or more</option>
            </select></span>
        </label>

        <label class="d-filter-field">Sort by
          <span class="d-input"><?= icon('ArrowDownWideNarrow', 17) ?>
            <select name="sort">
              <option value="">Recommended</option>
              <option value="price">Price, low to high</option>
              <option value="soonest">Departing soonest</option>
              <option value="longest">Longest journey</option>
            </select></span>
        </label>

        <?= button('Apply filters', ['type' => 'submit', 'block' => true, 'after' => 'ArrowRight']) ?>
      </form>

      <a class="d-listing-link" href="<?= e(url('message')) ?>" style="justify-content:center">
        Plan a custom trip<?= icon('ArrowRight', 15) ?></a>
    </aside>

    <div>
      <div class="d-result-bar">
        <span><?= count($packages) ?> <?= count($packages) === 1 ? 'journey' : 'journeys' ?> available</span>
        <span class="d-result-note">Prices are per adult</span>
      </div>

      <?php if ($packages === []): ?>
      <div class="empty-state">
        <?= icon('Search', 32) ?>
        <h2>No packages here yet</h2>
        <p>Please call us and we will put a journey together for your group.</p>
        <?= button('All packages', ['href' => url('packages')]) ?>
      </div>
      <?php else: ?>
      <div class="d-cards">
        <?php foreach ($packages as $index => $package):
            $next = $nextOf($package);
            $href = url('package/' . $package['slug']) . ($next ? '?date=' . urlencode($next['depart_date']) : ''); ?>
        <article class="d-pkg-card">
          <a class="d-pkg-photo" href="<?= e($href) ?>" tabindex="-1" aria-hidden="true">
            <?= photo($package['cover_image'], $package['name']) ?>
            <?php /* One badge, on the soonest journey: a badge on every card says nothing. */ ?>
            <?php if ($next && $index === 0): ?><?= badge('Next departure', 2) ?><?php endif ?>
          </a>
          <div class="d-pkg-body">
            <h3><a href="<?= e($href) ?>"><?= e($package['name']) ?></a></h3>
            <div class="d-pkg-meta">
              <span><?= icon('CalendarDays', 16) ?><?= $next ? e(dateLabel($next['depart_date'])) : 'Dates on request' ?></span>
              <span><?= icon('Clock', 16) ?><?= (int)$package['days'] ?> Days</span>
            </div>
            <?php /* The card shows the first lines of the description; the full
                     text belongs on the detail page. */ ?>
            <?php if (($package['description'] ?? '') !== ''): ?>
            <p class="d-pkg-desc"><?= e($package['description']) ?></p>
            <?php endif ?>
            <div class="d-pkg-inc">
              <?php foreach (App\Data\Packages::includes((int)$package['id']) as $include): ?>
              <span><?= icon($include['icon'], 18) ?><?= e($include['label']) ?></span>
              <?php endforeach ?>
            </div>
            <div class="d-pkg-foot">
              <span>From <strong><?= e(App\Support\Money::sarAsLkr((int)$package['price_sar'])) ?></strong></span>
              <?= button('View Package', ['href' => $href, 'extra' => 'd-pkg-btn']) ?>
            </div>
          </div>
        </article>
        <?php endforeach ?>
      </div>
      <?php endif ?>
    </div>
  </div>
</div>
