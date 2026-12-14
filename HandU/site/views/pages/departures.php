<?php
/**
 * Group departures: every open date across all packages.
 *
 * Mirrors src/pages/packages.js departuresPage(). The page leads with the
 * soonest group as a ticket, says why travelling this way is the sensible
 * choice, and then lists every departure with the two numbers a pilgrim
 * actually weighs — how big the group is, and how many places are left.
 *
 * @var array  $departures  each row: name, slug, cover_image, days, stars,
 *                          group_size, seats_left, depart_date, price_sar
 * @var string $type
 */
$type = $type ?? 'All';
$types = ['All', 'Umrah', 'Hajj'];
$soonest = $departures[0] ?? null;

$benefits = [
    ['Users', 'One party, one price', 'Shared coach and a shared hotel block are what make the fare.'],
    ['Compass', 'A guide who knows the rites', 'Tawaf, sa’i and the days of Hajj, done with someone who has led them many times.'],
    ['Headset', 'A coordinator with you', 'One number to call from Colombo, Jeddah, Makkah or Madinah.'],
    ['ShieldCheck', 'Nothing left to arrange', 'Visa, flights, hotels, transport and ziyarah are handled before you fly.'],
];
?>
<?php /* Wide screens get the table; below 960px only the phone tree shows. */ ?>
<div class="desk-only">
  <?= App\Support\View::render('desktop/departures', get_defined_vars()) ?>
</div>
<div class="phone-only">
<div class="screen">
  <header class="screen-head">
    <div class="title-row">
      <?= iconButton('ChevronLeft', 'Back', ['href' => url('home'), 'size' => 26]) ?>
      <h1>Group Departures</h1>
    </div>
    <p>Travel with a group, the way most pilgrims do.</p>
  </header>

  <div class="catalog-tools">
    <nav class="segments segments-1" aria-label="Group type">
      <?php foreach ($types as $name): ?>
      <a href="<?= e(url($name === 'All' ? 'departures' : 'departures?type=' . urlencode($name))) ?>"
         aria-pressed="<?= $name === $type ? 'true' : 'false' ?>"
         <?= $name === $type ? 'aria-current="page"' : '' ?>><?= e($name) ?></a>
      <?php endforeach ?>
    </nav>
  </div>

  <div class="screen-scroll inset-screen departures">
    <?php if ($soonest): ?>
    <section class="group-lead surface surface-1" data-reveal>
      <span class="group-lead-tag"><?= icon('Users', 13) ?> Next group</span>
      <h2><?= e($soonest['name']) ?></h2>
      <p class="group-lead-when">
        <?= e(shortDate($soonest['depart_date'])) ?> – <?= e(shortDate(addDays($soonest['depart_date'], (int)$soonest['days']))) ?> · <?= (int)$soonest['days'] ?> days
      </p>
      <div class="group-lead-facts">
        <div><b><?= (int)$soonest['group_size'] ?></b><small>travellers</small></div>
        <div><b><?= (int)$soonest['seats_left'] ?></b><small>places left</small></div>
        <div><b><?= (int)$soonest['stars'] ?>★</b><small>hotels</small></div>
      </div>
      <?= button('Join this group', [
          'href' => url('package/' . $soonest['slug']),
          'block' => true,
          'extra' => 'group-lead-cta',
      ]) ?>
    </section>
    <?php endif ?>

    <h2 class="group-head">Why groups</h2>
    <ul class="group-why">
      <?php foreach ($benefits as [$glyph, $title, $detail]): ?>
      <li data-reveal>
        <span class="group-why-icon"><?= icon($glyph, 17) ?></span>
        <div><b><?= e($title) ?></b><small><?= e($detail) ?></small></div>
      </li>
      <?php endforeach ?>
    </ul>

    <?php if ($departures): ?>
    <h2 class="group-head">All departures</h2>
    <div class="departures">
      <?php foreach ($departures as $row): ?>
      <article class="departure-row surface surface-1" data-reveal>
        <?= photo($row['cover_image'], '', true) ?>
        <div class="departure-text">
          <h3><?= e($row['name']) ?></h3>
          <p class="departure-when">
            <?= e(shortDate($row['depart_date'])) ?> – <?= e(shortDate(addDays($row['depart_date'], (int)$row['days']))) ?>
          </p>
          <p class="departure-group">
            <?= icon('Users', 12) ?>
            <?= (int)$row['group_size'] ?> travelling · <?= (int)$row['seats_left'] ?> places left
          </p>
          <span class="from-price">From <strong><?= e(App\Support\Money::sarAsLkr((int)$row['price_sar'])) ?></strong></span>
        </div>
        <?= button('View', ['size' => 'sm', 'href' => url('package/' . $row['slug'])]) ?>
      </article>
      <?php endforeach ?>
    </div>
    <?php else: ?>
    <div class="empty-state surface surface-1">
      <?= tile('CalendarDays', 1, 28) ?>
      <h2>No open departures just now</h2>
      <p>Our next dates are being confirmed. Tell us when you would like to travel.</p>
      <?= button('Request a Custom Trip', ['href' => url('customize'), 'after' => 'ArrowRight']) ?>
    </div>
    <?php endif ?>

    <?= button('Ask about a private group', [
        'variant' => 3,
        'href' => url('customize'),
        'block' => true,
        'extra' => 'mt-5',
    ]) ?>
  </div>
</div>
</div>
