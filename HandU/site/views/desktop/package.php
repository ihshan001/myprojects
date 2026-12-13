<?php
/**
 * Package detail, wide screens.
 *
 * src/site/catalog.js sitePackageDetail(): a two-column head — the photograph on
 * the left, the summary and its facts on the right — then tabs for the overview,
 * the itinerary and what is included, then the departures as a row of chips.
 *
 * The phone page keeps its photo-first flow with the action band at the foot;
 * this is the same content in the shape a wide page can hold.
 *
 * @var array $package
 * @var array $dates
 * @var array $includes
 * @var array $hotels
 * @var array $related
 */
require_once __DIR__ . '/shell.php';

$priceLkr = App\Support\Money::sarAsLkr((int)$package['price_sar']);
$openDates = array_values(array_filter(
    $dates,
    fn($d) => (int)$d['is_open'] === 1 && (int)$d['seats_left'] > 0
));
$firstOpen = $openDates[0] ?? null;
$bookHref = url('booking?package=' . $package['slug']) . ($firstOpen ? '&date=' . urlencode($firstOpen['depart_date']) : '');
?>

<div class="d-page desk-page">
  <?= deskHeader(url('packages')) ?>

  <section class="d-detail">
    <div class="d-detail-media">
      <?= photo($package['cover_image'], $package['name']) ?>
      <span class="d-detail-tag"><?= e($package['trip_type']) ?> · <?= (int)$package['stars'] ?>★ hotels</span>
    </div>

    <div class="d-detail-summary">
      <p class="d-eyebrow"><span></span><?= e($package['trip_type']) ?> Journey</p>
      <h1><?= e($package['name']) ?></h1>
      <p class="d-detail-lede"><?= e(excerpt($package['description'], 180)) ?></p>

      <dl class="d-detail-facts">
        <div>
          <dt><?= icon('CalendarDays', 14) ?>Next departure</dt>
          <dd><?= $firstOpen ? e(dateLabel($firstOpen['depart_date'])) : 'On request' ?></dd>
        </div>
        <div>
          <dt><?= icon('Clock', 14) ?>Duration</dt>
          <dd><?= (int)$package['days'] ?> days</dd>
        </div>
        <div>
          <dt><?= icon('MapPin', 14) ?>Route</dt>
          <dd><?= e($package['route']) ?></dd>
        </div>
        <div>
          <dt><?= icon('Users', 14) ?>Group</dt>
          <dd><?= $firstOpen ? (int)$firstOpen['group_size'] . ' travelling · ' . (int)$firstOpen['seats_left'] . ' left' : 'On request' ?></dd>
        </div>
      </dl>

      <div class="d-detail-price">
        <span>From</span><strong><?= e($priceLkr) ?></strong><small>per person</small>
      </div>

      <div class="d-detail-actions">
        <?= button('Book this journey', ['href' => $bookHref, 'after' => 'ArrowRight']) ?>
        <?= button('Ask a question', ['variant' => 3, 'href' => url('message')]) ?>
      </div>
      <p class="d-detail-note"><?= icon('Info', 14) ?>No payment is taken online. The office confirms your place by phone.</p>
    </div>
  </section>

  <div class="d-detail-tabs">
    <nav class="d-tabs" aria-label="Journey sections">
      <a href="#overview" aria-current="page">Overview</a>
      <a href="#itinerary">Itinerary</a>
      <a href="#included">What is included</a>
    </nav>
  </div>

  <section class="d-copy-page" id="overview">
    <div class="d-overview">
      <h2 class="d-sub-title">About this journey</h2>
      <p><?= paragraph($package['description']) ?></p>
    </div>

    <?php if ($hotels): ?>
    <h2 class="d-sub-title">Where you stay</h2>
    <div class="d-checks">
      <?php foreach ($hotels as $hotel): ?>
      <div class="d-contact-card" style="padding:14px 16px">
        <b><?= e($hotel['name']) ?></b>
        <small><?= e($hotel['city']) ?> · <?= (int)$hotel['stars'] ?>★<?= $hotel['distance_note'] !== '' ? ' · ' . e($hotel['distance_note']) : '' ?></small>
      </div>
      <?php endforeach ?>
    </div>
    <p class="d-detail-note"><?= icon('Info', 14) ?>Hotel names are confirmed with your final quote.</p>
    <?php endif ?>
  </section>

  <section class="d-copy-page" id="included" style="padding-top:0">
    <h2 class="d-sub-title">What is included</h2>
    <ul class="d-checks">
      <?php foreach ($includes as $include): ?>
      <li><?= icon('CircleCheck', 17) ?><?= e($include['label']) ?></li>
      <?php endforeach ?>
    </ul>
  </section>

  <section class="d-copy-page d-detail-departures" id="itinerary" style="padding-top:0">
    <h2 class="d-sub-title">Departures</h2>
    <?php if ($dates): ?>
    <div class="d-dep-list">
      <?php foreach ($dates as $date):
          $soldOut = (int)$date['seats_left'] < 1 || (int)$date['is_open'] !== 1; ?>
      <div class="d-dep">
        <span class="d-dep-date"><?= icon('CalendarDays', 16) ?>
          <b><?= e(shortDate($date['depart_date'])) ?></b>
          <small><?= (int)$date['group_size'] ?> travelling</small></span>
        <span class="d-dep-seats"><?= $soldOut ? 'Fully booked' : (int)$date['seats_left'] . ' places left' ?></span>
        <span class="d-dep-price"><?= e(App\Support\Money::sarAsLkr((int)$package['price_sar'])) ?>
          <?= $soldOut ? '' : icon('ArrowRight', 15) ?></span>
      </div>
      <?php endforeach ?>
    </div>
    <?php else: ?>
    <p class="d-detail-note">No departures are scheduled yet. Ask us and we will find you a date.</p>
    <?php endif ?>

    <?php if ($related): ?>
    <h2 class="d-sub-title">Other <?= e($package['trip_type']) ?> journeys</h2>
    <div class="d-cards">
      <?php foreach (array_slice($related, 0, 3) as $other): ?>
      <article class="d-pkg-card">
        <a class="d-pkg-photo" href="<?= e(url('package/' . $other['slug'])) ?>" tabindex="-1" aria-hidden="true">
          <?= photo($other['cover_image'], $other['name']) ?>
        </a>
        <div class="d-pkg-body">
          <h3><a href="<?= e(url('package/' . $other['slug'])) ?>"><?= e($other['name']) ?></a></h3>
          <div class="d-pkg-meta">
            <span><?= icon('Clock', 16) ?><?= (int)$other['days'] ?> Days</span>
            <span><?= icon('Users', 16) ?><?= (int)$other['stars'] ?>★ hotels</span>
          </div>
          <div class="d-pkg-foot">
            <span>From <strong><?= e(App\Support\Money::sarAsLkr((int)$other['price_sar'])) ?></strong></span>
            <?= button('View Package', ['href' => url('package/' . $other['slug']), 'extra' => 'd-pkg-btn']) ?>
          </div>
        </div>
      </article>
      <?php endforeach ?>
    </div>
    <?php endif ?>
  </section>
</div>
