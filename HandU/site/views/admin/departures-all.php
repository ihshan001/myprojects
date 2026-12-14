<?php
/**
 * The office-wide departure board. It answers what is leaving, how much room
 * is left and what date needs attention, with one card per departure rather
 * than a table that makes those decisions hard to scan.
 *
 * @var array  $rows
 * @var string $filter upcoming | past | closed | all
 */
$tabs = [
    'upcoming' => 'Coming up',
    'closed'   => 'Closed dates',
    'past'     => 'Past departures',
    'all'      => 'Everything',
];
$today = gmdate('Y-m-d');
$placesForSale = 0;
$activeBookings = 0;
$fillingFast = 0;
$nextDeparture = null;
foreach ($rows as $row) {
    $left = (int)$row['seats_left'];
    $total = (int)$row['seats_total'];
    $onSale = (int)$row['is_open'] === 1 && $row['depart_date'] >= $today && $left > 0;
    if ($onSale) {
        $placesForSale += $left;
        if ($left <= 5) { $fillingFast++; }
        if ($nextDeparture === null) { $nextDeparture = $row; }
    }
    $activeBookings += (int)($row['bookings'] ?? 0);
}
?>

<div class="a-dep-board-head">
  <div>
    <p class="a-dep-eyebrow">The group travel schedule</p>
    <h2>Every departure, in one place</h2>
    <p class="a-note">See what is leaving, what is still for sale and which groups need a closer look.</p>
  </div>
  <a class="a-btn" href="<?= e(url('admin/packages')) ?>"><?= icon('Plus', 16) ?> Choose a package to add dates</a>
</div>

<?php if ($filter === 'upcoming' && $nextDeparture):
    $nextDate = strtotime($nextDeparture['depart_date'] . ' 00:00:00 UTC');
?>
<div class="a-dep-next">
  <div class="a-dep-next-icon"><?= icon('CalendarDays', 25) ?></div>
  <div class="a-dep-next-copy">
    <span>Next group leaving</span>
    <b><?= e(date('l j F Y', $nextDate)) ?></b>
    <small><?= e($nextDeparture['name']) ?> · <?= e($nextDeparture['trip_type']) ?></small>
  </div>
  <a class="a-btn ghost small" href="<?= e(url('admin/departures/' . (int)$nextDeparture['package_id'] . '?month=' . substr($nextDeparture['depart_date'], 0, 7) . '#d-' . (int)$nextDeparture['id'])) ?>">Open this date</a>
</div>
<?php endif ?>

<div class="a-dep-stats">
  <div class="a-dep-stat"><span>Dates in this view</span><b><?= count($rows) ?></b></div>
  <div class="a-dep-stat"><span>Places available to book</span><b><?= $placesForSale ?></b></div>
  <div class="a-dep-stat"><span>Active bookings</span><b><?= $activeBookings ?></b></div>
  <div class="a-dep-stat<?= $fillingFast > 0 ? ' is-attention' : '' ?>"><span>Filling fast</span><b><?= $fillingFast ?></b></div>
</div>

<nav class="a-dep-filters" aria-label="Filter departures">
  <?php foreach ($tabs as $key => $label): ?>
  <a href="<?= e(url('admin/departures' . ($key === 'upcoming' ? '' : '?show=' . $key))) ?>"
     <?= $filter === $key ? 'aria-current="page"' : '' ?>><?= e($label) ?></a>
  <?php endforeach ?>
</nav>

<?php if ($rows): ?>
<div class="a-dep-list">
  <?php foreach ($rows as $row):
      $left = (int)$row['seats_left'];
      $total = (int)$row['seats_total'];
      $open = (int)$row['is_open'] === 1;
      $past = $row['depart_date'] < $today;
      $state = $past ? 'past' : (!$open ? 'closed' : ($left < 1 ? 'sold' : ($left <= 5 ? 'low' : 'open')));
      $label = $past ? 'Past departure' : (!$open ? 'Sales closed' : ($left < 1 ? 'Sold out' : ($left <= 5 ? 'Filling fast' : 'On sale')));
      $taken = max(0, $total - $left);
      $fill = $total > 0 ? min(100, (int)round($taken * 100 / $total)) : 0;
      $price = (int)($row['price_override_sar'] ?? 0) > 0
          ? (int)$row['price_override_sar'] : (int)($row['price_sar'] ?? 0);
      $timestamp = strtotime($row['depart_date'] . ' 00:00:00 UTC');
  ?>
  <article class="a-dep-row">
    <div class="a-dep-date" aria-label="<?= e(date('l j F Y', $timestamp)) ?>">
      <span><?= e(date('M', $timestamp)) ?></span>
      <b><?= e(date('j', $timestamp)) ?></b>
      <small><?= e(date('D', $timestamp)) ?></small>
    </div>
    <div class="a-dep-main">
      <div class="a-dep-titleline">
        <div>
          <span class="a-dep-type"><?= e($row['trip_type']) ?></span>
          <h3><?= e($row['name']) ?></h3>
          <p><?= (int)$row['days'] ?> days · <?= (int)$row['stars'] ?>-star hotels · Group plan <?= (int)$row['group_size'] ?></p>
        </div>
        <span class="a-dep-state is-<?= e($state) ?>"><?= e($label) ?></span>
      </div>
      <div class="a-dep-capacity">
        <div class="a-dep-capacity-head">
          <b><?= $left ?> places left</b>
          <span><?= $taken ?> of <?= $total ?> no longer for sale<?php if ((int)($row['seats_held'] ?? 0) > 0): ?> · <?= (int)$row['seats_held'] ?> on hold<?php endif ?></span>
        </div>
        <div class="a-dep-meter" role="progressbar" aria-label="Places no longer for sale"
             aria-valuemin="0" aria-valuemax="<?= max(1, $total) ?>" aria-valuenow="<?= min($total, $taken) ?>">
          <span class="is-<?= e($state) ?>" style="width:<?= $fill ?>%"></span>
        </div>
        <div class="a-dep-details">
          <span><?= (int)$row['bookings'] ?> active booking<?= (int)$row['bookings'] === 1 ? '' : 's' ?></span>
          <span><?= $price > 0 ? 'SAR ' . number_format($price) . ' per person' : 'Package price' ?></span>
        </div>
      </div>
    </div>
    <div class="a-dep-actions">
      <a class="a-btn small" href="<?= e(url('admin/departures/' . (int)$row['package_id'] . '?month=' . substr($row['depart_date'], 0, 7) . '#d-' . (int)$row['id'])) ?>">Manage date</a>
      <a class="a-btn ghost small" href="<?= e(url('package/' . rawurlencode((string)$row['slug']))) ?>">View package</a>
    </div>
  </article>
  <?php endforeach ?>
</div>
<?php else: ?>
<div class="a-empty a-dep-empty">
  <span class="a-dep-empty-icon"><?= icon('CalendarDays', 28) ?></span>
  <b>No departure dates in this view</b>
  <p class="a-note">Choose a package to add a date. You can add one date or set up a repeating run.</p>
  <a class="a-btn small" href="<?= e(url('admin/packages')) ?>">Choose a package</a>
</div>
<?php endif ?>

<style>
  .a-dep-board-head { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; justify-content: space-between; margin: 0 0 16px; }
  .a-dep-board-head h2 { margin: 0; font-size: clamp(20px, 2.4vw, 27px); letter-spacing: -.02em; }
  .a-dep-eyebrow { margin: 0 0 4px; color: #0c6b4f; text-transform: uppercase; letter-spacing: .1em; font-size: 10.5px; font-weight: 750; }
  .a-dep-next { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; padding: 15px 18px; margin-bottom: 13px;
    border: 1px solid rgba(12,107,79,.2); border-radius: 15px; background: linear-gradient(110deg, #f0f8f4, #fff); }
  .a-dep-next-icon { width: 44px; height: 44px; display: grid; place-items: center; flex: 0 0 auto;
    border-radius: 13px; color: #0c6b4f; background: rgba(12,107,79,.1); }
  .a-dep-next-copy { display: grid; gap: 2px; flex: 1 1 220px; }
  .a-dep-next-copy span { color: #0c6b4f; font-size: 10.5px; font-weight: 750; letter-spacing: .08em; text-transform: uppercase; }
  .a-dep-next-copy b { font-size: 16px; }
  .a-dep-next-copy small { color: #6b7280; font-size: 12px; }
  .a-dep-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 0 0 16px; }
  .a-dep-stat { display: grid; gap: 4px; padding: 13px 15px; border: 1px solid rgba(0,0,0,.08); border-radius: 12px; background: #fff; }
  .a-dep-stat span { color: #6b7280; font-size: 11px; font-weight: 650; }
  .a-dep-stat b { font-size: 23px; line-height: 1.1; font-variant-numeric: tabular-nums; }
  .a-dep-stat.is-attention { background: #fff8e8; border-color: #f0d794; }
  .a-dep-stat.is-attention b { color: #a16207; }
  .a-dep-filters { display: flex; gap: 6px; overflow: auto; padding: 2px 1px 10px; margin-bottom: 4px; }
  .a-dep-filters a { flex: 0 0 auto; padding: 8px 12px; border: 1px solid transparent; border-radius: 999px;
    color: #57534e; text-decoration: none; font-size: 12.5px; font-weight: 650; }
  .a-dep-filters a:hover { background: #fff; border-color: rgba(0,0,0,.08); }
  .a-dep-filters a[aria-current="page"] { color: #fff; background: #0c6b4f; }
  .a-dep-list { display: grid; gap: 10px; }
  .a-dep-row { display: grid; grid-template-columns: 64px minmax(0, 1fr) auto; gap: 15px; align-items: center;
    padding: 14px; border: 1px solid rgba(0,0,0,.08); border-radius: 14px; background: #fff; }
  .a-dep-row:hover { border-color: rgba(12,107,79,.3); box-shadow: 0 6px 22px rgba(17,24,39,.04); }
  .a-dep-date { display: grid; justify-items: center; align-content: center; gap: 1px; min-height: 68px;
    border-radius: 11px; background: #f4f1ea; color: #44403c; font-variant-numeric: tabular-nums; }
  .a-dep-date span { color: #0c6b4f; font-size: 10px; font-weight: 750; letter-spacing: .08em; text-transform: uppercase; }
  .a-dep-date b { font-size: 25px; line-height: 1; }
  .a-dep-date small { color: #78716c; font-size: 9.5px; text-transform: uppercase; }
  .a-dep-main { min-width: 0; }
  .a-dep-titleline { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: flex-start; justify-content: space-between; }
  .a-dep-titleline h3 { display: inline; margin: 0; font-size: 15px; }
  .a-dep-titleline p { margin: 3px 0 0; color: #78716c; font-size: 11.5px; }
  .a-dep-type { display: block; margin-bottom: 2px; color: #78716c; font-size: 10px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
  .a-dep-state { display: inline-flex; align-items: center; flex: 0 0 auto; padding: 5px 9px; border-radius: 999px; font-size: 10.5px; font-weight: 700; }
  .a-dep-state.is-open { color: #166534; background: #e9f8ee; }
  .a-dep-state.is-low { color: #92400e; background: #fff3cd; }
  .a-dep-state.is-sold { color: #991b1b; background: #fee2e2; }
  .a-dep-state.is-closed, .a-dep-state.is-past { color: #57534e; background: #f1f0ee; }
  .a-dep-capacity { margin-top: 10px; }
  .a-dep-capacity-head { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; justify-content: space-between; }
  .a-dep-capacity-head b { font-size: 12px; }
  .a-dep-capacity-head span, .a-dep-details { color: #78716c; font-size: 10.5px; }
  .a-dep-meter { height: 6px; overflow: hidden; margin: 5px 0; border-radius: 999px; background: #e7e5e4; }
  .a-dep-meter > span { display: block; height: 100%; border-radius: inherit; background: #2f855a; }
  .a-dep-meter > span.is-low { background: #d97706; }
  .a-dep-meter > span.is-sold { background: #dc2626; }
  .a-dep-meter > span.is-closed, .a-dep-meter > span.is-past { background: #9ca3af; }
  .a-dep-details { display: flex; flex-wrap: wrap; gap: 4px 12px; justify-content: space-between; }
  .a-dep-actions { display: grid; justify-items: stretch; gap: 6px; }
  .a-dep-actions .a-btn { justify-content: center; white-space: nowrap; }
  .a-dep-empty { padding: 30px 20px; }
  .a-dep-empty-icon { display: grid; place-items: center; width: 54px; height: 54px; margin: 0 auto 10px;
    border-radius: 16px; color: #0c6b4f; background: #eaf5ef; }
  .a-dep-empty .a-btn { margin-top: 14px; }
  @media (max-width: 760px) {
    .a-dep-row { grid-template-columns: 54px minmax(0, 1fr); gap: 10px; padding: 11px; }
    .a-dep-date { grid-row: span 2; min-height: 62px; }
    .a-dep-actions { grid-column: 2; display: flex; flex-wrap: wrap; }
    .a-dep-actions .a-btn { flex: 1 1 120px; }
  }
  @media (max-width: 480px) {
    .a-dep-board-head { align-items: stretch; }
    .a-dep-board-head .a-btn { justify-content: center; }
    .a-dep-state { margin-top: 5px; }
    .a-dep-details { font-size: 10px; }
  }
</style>
