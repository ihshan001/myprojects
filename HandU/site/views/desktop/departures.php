<?php
/**
 * Group departures, wide screens.
 *
 * src/site/catalog.js siteDepartures(): a title, the type tabs, then the
 * departures as a table — photograph, journey, group size, places left, price
 * and the action, one row each. A wide page can show all six columns at once,
 * which is the whole reason this page wants a table instead of cards.
 *
 * @var array  $departures
 * @var string $type
 */
require_once __DIR__ . '/shell.php';

$type = ($type ?? '') === 'All' ? '' : ($type ?? '');
$soonest = $departures[0] ?? null;
?>

<div class="d-page desk-page">
  <?= deskHeader(url('departures')) ?>

  <div class="d-listing">
    <div class="d-listing-head">
      <div>
        <p class="d-eyebrow"><span></span>Group Travel</p>
        <h1>Group Departures</h1>
        <p>Travel with a group, the way most pilgrims do.</p>
      </div>
      <a class="d-listing-link" href="<?= e(url('packages')) ?>">
        <?= icon('Store', 16) ?>All packages</a>
    </div>

    <nav class="d-tabs" aria-label="Group type">
      <?php foreach (['All' => 'All', 'Umrah' => 'Umrah', 'Hajj' => 'Hajj'] as $key => $label): ?>
      <a href="<?= e(url($key === 'All' ? 'departures' : 'departures?type=' . urlencode($key))) ?>"
         <?= ($key === 'All' ? $type === '' : $type === $key) ? 'aria-current="page"' : '' ?>><?= e($label) ?></a>
      <?php endforeach ?>
    </nav>
  </div>

  <?php if ($soonest): ?>
  <div class="d-next" style="margin-top:34px">
    <div class="d-next-title">
      <span class="d-pill"><?= icon('Users', 15, true) ?>Next group</span>
      <strong><?= e($soonest['name']) ?></strong>
      <p><?= e(shortDate($soonest['depart_date'])) ?> – <?= e(shortDate(addDays($soonest['depart_date'], (int)$soonest['days']))) ?>
        · <?= (int)$soonest['days'] ?> days · <?= (int)$soonest['stars'] ?>★ hotels</p>
    </div>
    <div class="d-count">
      <div><b><?= (int)$soonest['group_size'] ?></b><span>Travellers</span></div>
      <div><b><?= (int)$soonest['seats_left'] ?></b><span>Places left</span></div>
      <div><b><?= (int)$soonest['days'] ?></b><span>Days</span></div>
      <div><b><?= (int)$soonest['stars'] ?>★</b><span>Hotels</span></div>
    </div>
    <div class="d-next-side">
      <span>From</span><strong><?= e(App\Support\Money::sarAsLkr((int)$soonest['price_sar'])) ?></strong><small>per person</small>
      <?= button('Join this group', ['href' => url('package/' . $soonest['slug']), 'after' => 'ArrowRight']) ?>
    </div>
  </div>
  <?php endif ?>

  <div class="d-table" role="table" aria-label="Group departures">
    <div class="d-table-row" role="row" style="background:none;border:0;font-size:11.5px;text-transform:uppercase;letter-spacing:.1em;color:var(--muted)">
      <span role="columnheader">Journey</span>
      <span role="columnheader">Dates</span>
      <span role="columnheader">Group</span>
      <span role="columnheader">Places</span>
      <span role="columnheader">From</span>
      <span role="columnheader"></span>
    </div>
    <?php foreach ($departures as $row): ?>
    <div class="d-table-row" role="row">
      <span class="d-table-photo" role="cell"><?= photo($row['cover_image'], $row['name'], true) ?></span>
      <span role="cell">
        <b><?= e($row['name']) ?></b>
        <small><?= e($row['trip_type'] ?? '') ?> · <?= (int)$row['days'] ?> days · <?= (int)$row['stars'] ?>★</small>
      </span>
      <span role="cell"><?= icon('CalendarDays', 14) ?><?= e(shortDate($row['depart_date'])) ?></span>
      <span role="cell"><?= icon('Users', 14) ?><?= (int)$row['group_size'] ?> travelling</span>
      <span role="cell"><strong><?= (int)$row['seats_left'] > 0 ? (int)$row['seats_left'] . ' left' : 'Full' ?></strong></span>
      <span role="cell">
        <?= button('View', ['href' => url('package/' . $row['slug']), 'extra' => 'd-pkg-btn']) ?>
      </span>
    </div>
    <?php endforeach ?>
  </div>

  <?php if ($departures === []): ?>
  <div class="d-copy-page">
    <div class="empty-state">
      <?= icon('Users', 32) ?>
      <h2>No group departures open</h2>
      <p>Call the office and we will hold places on the next group we form.</p>
      <?= button('See packages', ['href' => url('packages')]) ?>
    </div>
  </div>
  <?php endif ?>
</div>
