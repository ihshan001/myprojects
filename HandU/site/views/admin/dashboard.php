<?php
/**
 * The dashboard: what needs doing, and what is going out.
 *
 * Two questions, so two panels above the fold — the requests waiting on a reply,
 * and the next departures with how full they are. Everything else on the screen
 * is a count you can click through.
 *
 * @var array $counts
 * @var array $recent
 * @var array $nextDepartures
 * @var int   $packageCount
 * @var int   $departureCount
 * @var int   $released
 * @var int   $revenue
 */
?>
<?php if ($released > 0): ?>
<div class="a-flash"><?= $released ?> expired hold(s) released — those seats are back on sale.</div>
<?php endif ?>

<div class="a-stats">
  <div class="a-stat"><b><?= (int)($counts['new'] ?? 0) ?></b><span>New enquiries</span></div>
  <div class="a-stat"><b><?= (int)($counts['contacted'] ?? 0) ?></b><span>Awaiting reply</span></div>
  <div class="a-stat"><b><?= (int)($counts['booked'] ?? 0) ?></b><span>Confirmed bookings</span></div>
  <div class="a-stat"><b><?= e(App\Support\Money::format($revenue)) ?></b><span>Value of confirmed bookings</span></div>
  <div class="a-stat"><b><?= $packageCount ?></b><span>Packages</span></div>
  <div class="a-stat"><b><?= $departureCount ?></b><span>Open departures</span></div>
</div>

<div class="a-card">
  <div class="a-head" style="margin-bottom:12px">
    <h2 style="margin:0">Next departures</h2>
    <a class="a-btn ghost small" href="<?= e(url('admin/departures')) ?>">The whole diary</a>
  </div>
  <?php if ($nextDepartures): ?>
  <table class="a-table">
    <thead><tr><th>Date</th><th>Journey</th><th>Places</th><th>Bookings</th><th>Status</th></tr></thead>
    <tbody>
      <?php foreach ($nextDepartures as $row):
          $left = (int)$row['seats_left'];
          $open = (int)$row['is_open'] === 1;
          $state = !$open ? 'closed' : ($left < 1 ? 'sold' : ($left <= 5 ? 'low' : 'open'));
          $label = !$open ? 'closed' : ($left < 1 ? 'sold out' : ($left <= 5 ? 'few left' : 'open'));
      ?>
      <tr>
        <td data-label="Date"><b><?= e(date('D j M', strtotime($row['depart_date']))) ?></b></td>
        <td data-label="Journey">
          <a href="<?= e(url('admin/departures/' . (int)$row['package_id'])) ?>"><?= e($row['name']) ?></a>
        </td>
        <td data-label="Places"><?= $left ?> <small>of <?= (int)$row['seats_total'] ?></small></td>
        <td data-label="Bookings"><?= (int)$row['bookings'] > 0 ? (int)$row['bookings'] . ' booked' : '<span class="a-note">none</span>' ?></td>
        <td data-label="Status">
          <span class="a-pill <?= $state === 'closed' ? 'lost' : ($state === 'open' ? 'booked' : 'new') ?>"><?= e($label) ?></span>
        </td>
      </tr>
      <?php endforeach ?>
    </tbody>
  </table>
  <?php else: ?>
  <p class="a-note">No departures are open. Add dates from a package's departures screen.</p>
  <?php endif ?>
</div>

<div class="a-card">
  <div class="a-head" style="margin-bottom:12px">
    <h2 style="margin:0">Latest requests</h2>
    <a class="a-btn ghost small" href="<?= e(url('admin/enquiries')) ?>">All enquiries</a>
  </div>
  <?php if ($recent): ?>
  <table class="a-table">
    <thead><tr><th>Reference</th><th>Name</th><th>Type</th><th>Package</th><th>Total</th><th>Status</th><th>Received</th></tr></thead>
    <tbody>
      <?php foreach ($recent as $item): ?>
      <tr>
        <td data-label="Reference"><a href="<?= e(url('admin/enquiry/' . $item['id'])) ?>"><?= e($item['reference']) ?></a></td>
        <td data-label="Name"><?= e($item['name']) ?></td>
        <td data-label="Type"><?= e($item['kind']) ?></td>
        <td data-label="Package"><?= e($item['package_name'] ?? '—') ?></td>
        <td data-label="Total"><?= $item['total_lkr'] ? e(App\Support\Money::format((int)$item['total_lkr'])) : '—' ?></td>
        <td data-label="Status"><span class="a-pill <?= e($item['status']) ?>"><?= e($item['status']) ?></span></td>
        <td data-label="Received"><?= e(date('j M, H:i', strtotime($item['created_at'] . ' UTC'))) ?></td>
      </tr>
      <?php endforeach ?>
    </tbody>
  </table>
  <?php else: ?>
  <p class="a-note">No enquiries yet. They appear here the moment a form is submitted.</p>
  <?php endif ?>
  <div class="a-actions">
    <a class="a-btn" href="<?= e(url('admin/enquiries')) ?>">Open the inbox</a>
    <a class="a-btn ghost" href="<?= e(url('admin/packages')) ?>">Manage packages</a>
  </div>
</div>

<div class="a-card">
  <h2>What you can change without a developer</h2>
  <p class="a-note">
    Packages, prices, departure dates and seats · every heading and sentence on the site ·
    FAQs · policies · gallery photos and their captions · the exchange rate · office hours and phone numbers.
  </p>
</div>
