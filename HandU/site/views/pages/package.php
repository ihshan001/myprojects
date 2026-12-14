<?php
/**
 * Package detail.
 *
 * Mirrors src/pages/packages.js detailPage(): a full-bleed photograph with the
 * back and share tools over it, then a panel that overlaps it — the title and
 * the price side by side, the four inclusion pills, the trip rows, and the
 * departures. The action lives in .screen-actions, the fixed footer band.
 *
 * @var array $package
 * @var array $dates     every departure, open or sold out
 * @var array $includes
 * @var array $hotels
 * @var array $related
 */
$priceLkr = App\Support\Money::sarAsLkr((int)$package['price_sar']);
$openDates = array_values(array_filter(
    $dates,
    fn($d) => (int)$d['is_open'] === 1 && (int)$d['seats_left'] > 0
));
$firstOpen = $openDates[0] ?? null;
?>
<div class="desk-only">
  <?= App\Support\View::render('desktop/package', get_defined_vars()) ?>
</div>
<div class="phone-only">
<div class="screen">
  <div class="screen-scroll">
    <div class="detail-photo">
      <?= photo($package['cover_image'], $package['name']) ?>
      <div class="photo-tools">
        <?= iconButton('ArrowLeft', 'Back', ['href' => url('packages'), 'variant' => 4, 'size' => 21]) ?>
        <?= iconButton('Share2', 'Share package', [
            'variant' => 4,
            'size' => 21,
            'href' => 'https://wa.me/?text=' . rawurlencode($package['name'] . ' — ' . url('package/' . $package['slug'])),
            'target' => '_blank',
            'rel' => 'noreferrer',
        ]) ?>
      </div>
    </div>

    <article class="detail-panel">
      <div class="detail-title">
        <div>
          <h1><?= e($package['name']) ?></h1>
          <p><?= icon('CalendarDays', 13) ?><?= (int)$package['days'] ?> day journey · <?= (int)$package['stars'] ?>★ hotels</p>
        </div>
        <div class="detail-price">
          From<strong><?= e($priceLkr) ?></strong><small>per person</small>
        </div>
      </div>

      <div class="included-icons">
        <?php foreach ($includes as $include): ?>
        <div>
          <span><?= icon($include['icon'], 21) ?></span>
          <span><?= e($include['label']) ?></span>
        </div>
        <?php endforeach ?>
      </div>

      <div class="trip-rows surface surface-1">
        <dl class="data-rows">
        <div>
          <dt><?= icon('CalendarDays', 16) ?>Departure</dt>
          <dd><?= $firstOpen ? e(shortDate($firstOpen['depart_date'])) : 'On request' ?></dd>
        </div>
        <div>
          <dt><?= icon('MapPin', 16) ?>Destination</dt>
          <dd><?= e($package['route']) ?></dd>
        </div>
        <div>
          <dt><?= icon('Users', 16) ?>Group</dt>
          <dd>
            <?php if ($firstOpen): ?>
              <?= (int)$firstOpen['group_size'] ?> travelling · <?= (int)$firstOpen['seats_left'] ?> left
            <?php else: ?>
              On request
            <?php endif ?>
          </dd>
        </div>
        </dl>
      </div>

      <?php /* Group travel is the norm here, not a caveat, so it is stated once
               plainly rather than hedged in a footnote. */ ?>
      <p class="group-note">
        <?= icon('Users', 18) ?>
        <span><b>You travel as a group.</b> One coach, one hotel block and one guide for the party, with a coordinator from the office with you throughout.</span>
      </p>

    </article>

    <section class="detail-panel">
        <h2>About this journey</h2>
        <p><?= paragraph($package['description']) ?></p>
    </section>

      <?php if ($hotels): ?>
      <section class="detail-panel">
        <h2>Where you stay</h2>
        <div class="trip-rows surface surface-1">
          <dl class="data-rows">
          <?php foreach ($hotels as $hotel): ?>
          <div>
            <dt>
              <?= icon('Building2', 16) ?>
              <?= e($hotel['name']) ?>
            </dt>
            <dd>
              <?= e($hotel['city']) ?> · <?= (int)$hotel['stars'] ?>★<?= $hotel['distance_note'] !== '' ? ' · ' . e($hotel['distance_note']) : '' ?>
            </dd>
          </div>
          <?php endforeach ?>
          </dl>
        </div>
        <p class="caption">Hotel names are confirmed with your final quote.</p>
      </section>
      <?php endif ?>

      <section class="detail-panel">
        <h2>Departures</h2>
        <?php if ($dates): ?>
        <div class="trip-rows surface surface-1">
          <dl class="data-rows">
          <?php foreach ($dates as $date):
              $soldOut = (int)$date['seats_left'] < 1 || (int)$date['is_open'] !== 1;
          ?>
          <div<?= $soldOut ? ' aria-disabled="true"' : '' ?>>
            <dt>
              <?= icon('CalendarDays', 16) ?>
              <?= e(shortDate($date['depart_date'])) ?>
            </dt>
            <dd>
              <?php if ($soldOut): ?>
                Fully booked
              <?php else: ?>
                <?= (int)$date['seats_left'] ?> <?= (int)$date['seats_left'] === 1 ? 'place' : 'places' ?> left
                <small> · <?= (int)$date['group_size'] ?> travelling</small>
              <?php endif ?>
            </dd>
          </div>
          <?php endforeach ?>
          </dl>
        </div>
        <?php else: ?>
        <p class="caption">No departures are scheduled yet. Ask us and we will find you a date.</p>
        <?php endif ?>
      </section>

      <?php if ($related): ?>
      <section class="detail-panel">
        <h2>Other <?= e($package['trip_type']) ?> journeys</h2>
        <div class="package-list">
          <?php foreach ($related as $other): ?>
          <a class="package-card surface surface-1" href="<?= e(url('package/' . $other['slug'])) ?>">
            <div class="card-image">
              <?= photo($other['cover_image'], $other['name'], true) ?>
              <span class="card-nights"><?= (int)$other['days'] ?> days</span>
            </div>
            <div class="card-body">
              <div class="card-head">
                <h2><?= e($other['name']) ?></h2>
                <p class="card-route"><?= (int)$other['stars'] ?>★ hotels<i></i><?= e($other['trip_type']) ?></p>
              </div>
              <div class="card-foot">
                <span class="card-price">
                  <?= e(App\Support\Money::sarAsLkr((int)$other['price_sar'])) ?>
                  <small>per person</small>
                </span>
                <span class="card-go" aria-hidden="true"><?= icon('ArrowRight', 17) ?></span>
              </div>
            </div>
          </a>
          <?php endforeach ?>
        </div>
      </section>
      <?php endif ?>
  </div>

  <div class="screen-actions">
    <?php if ($firstOpen): ?>
    <?= button('Request seats', [
        'href' => url('book/' . $package['slug']),
        'block' => true,
        'size' => 'lg',
        'after' => 'ArrowRight',
    ]) ?>
    <?php else: ?>
    <?= button('Ask for dates', [
        'href' => url('customize'),
        'variant' => 3,
        'block' => true,
        'size' => 'lg',
        'after' => 'ArrowRight',
    ]) ?>
    <?php endif ?>
  </div>
</div>
</div>
