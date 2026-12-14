<?php
/**
 * The diary: every departure on every package, in date order.
 *
 * This is the screen the office opens first. It answers "what is going out
 * next, how full is it, and who is on it?" — and links straight into the date's
 * own calendar for the working detail.
 *
 * @var array  $rows
 * @var string $filter  upcoming | past | closed | all
 */
$tabs = [
    'upcoming' => 'Coming up',
    'closed'   => 'Closed dates',
    'past'     => 'Past',
    'all'      => 'Everything',
];
$today = gmdate('Y-m-d');
?>

<div class="a-card">
  <div class="a-head" style="margin-bottom:14px">
    <h2 style="margin:0">Every date, across every package</h2>
    <a class="a-btn ghost small" href="<?= e(url('admin/packages')) ?>">Packages</a>
  </div>

  <nav class="a-tabs" aria-label="Which dates">
    <?php foreach ($tabs as $key => $label): ?>
    <a class="a-btn <?= $filter === $key ? '' : 'ghost' ?> small"
       href="<?= e(url('admin/departures' . ($key === 'upcoming' ? '' : '?show=' . $key))) ?>"
       <?= $filter === $key ? 'aria-current="page"' : '' ?>><?= e($label) ?></a>
    <?php endforeach ?>
  </nav>

  <div class="a-stats" style="margin-top:16px">
    <div class="a-stat"><b><?= count($rows) ?></b><span>Dates shown</span></div>
    <div class="a-stat"><b><?= (int)array_sum(array_column($rows, 'seats_left')) ?></b><span>Places left</span></div>
    <div class="a-stat"><b><?= (int)array_sum(array_column($rows, 'bookings')) ?></b><span>Bookings taken</span></div>
  </div>
</div>

<div class="a-card">
  <table class="a-table">
    <thead><tr>
      <th>Date</th><th>Journey</th><th>Places</th><th>Group</th><th>Bookings</th><th>Status</th><th></th>
    </tr></thead>
    <tbody>
      <?php foreach ($rows as $row):
          $left = (int)$row['seats_left'];
          $open = (int)$row['is_open'] === 1;
          $past = $row['depart_date'] < $today;
          $state = $past ? 'closed' : (!$open ? 'closed' : ($left < 1 ? 'sold' : ($left <= 5 ? 'low' : 'open')));
          $label = $past ? 'past' : (!$open ? 'closed' : ($left < 1 ? 'sold out' : ($left <= 5 ? 'few left' : 'open')));
      ?>
      <tr>
        <td data-label="Date">
          <b><?= e(date('D j M Y', strtotime($row['depart_date']))) ?></b>
          <span class="a-dot is-<?= $state ?>"></span>
        </td>
        <td data-label="Journey">
          <a href="<?= e(url('admin/departures/' . (int)$row['package_id'])) ?>"><b><?= e($row['name']) ?></b></a>
          <small class="a-note"><?= e($row['trip_type']) ?> · <?= (int)$row['days'] ?> days · <?= (int)$row['stars'] ?>★</small>
        </td>
        <td data-label="Places"><b><?= $left ?></b> <small>of <?= (int)$row['seats_total'] ?></small></td>
        <td data-label="Group"><?= (int)$row['group_size'] ?> travelling</td>
        <td data-label="Bookings">
          <?php if ((int)$row['bookings'] > 0): ?>
          <a href="<?= e(url('admin/enquiries?q=' . $row['depart_date'])) ?>"><?= (int)$row['bookings'] ?> booked</a>
          <?php else: ?>
          <span class="a-note">none yet</span>
          <?php endif ?>
        </td>
        <td data-label="Status">
          <span class="a-pill <?= $state === 'closed' ? 'lost' : ($state === 'sold' ? 'new' : ($state === 'low' ? 'new' : 'booked')) ?>"><?= e($label) ?></span>
        </td>
        <td data-label="">
          <a class="a-btn ghost small" href="<?= e(url('admin/departures/' . (int)$row['package_id'] . '?month=' . substr($row['depart_date'], 0, 7))) ?>">Open date</a>
          <a class="a-btn ghost small" href="<?= e(url('package/' . $row['slug'])) ?>">View on site</a>
        </td>
      </tr>
      <?php endforeach ?>
      <?php if (!$rows): ?>
      <tr><td colspan="7" class="a-note" data-label="">Nothing here. Add a date from a package's departures screen.</td></tr>
      <?php endif ?>
    </tbody>
  </table>
</div>

<style>
  .a-tabs { display: flex; flex-wrap: wrap; gap: 8px; }
  .a-stat { margin: 0; }
</style>
