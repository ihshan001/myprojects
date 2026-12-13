<?php /** @var array $counts @var array $recent @var int $packageCount @var int $departureCount @var int $released @var int $revenue */ ?>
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
  <h2>Latest enquiries</h2>
  <?php if ($recent): ?>
  <table class="a-table">
    <thead><tr><th>Reference</th><th>Name</th><th>Type</th><th>Package</th><th>Total</th><th>Status</th><th>Received</th></tr></thead>
    <tbody>
      <?php foreach ($recent as $item): ?>
      <tr>
        <td><a href="<?= e(url('admin/enquiry/' . $item['id'])) ?>"><?= e($item['reference']) ?></a></td>
        <td><?= e($item['name']) ?></td>
        <td><?= e($item['kind']) ?></td>
        <td><?= e($item['package_name'] ?? '—') ?></td>
        <td><?= $item['total_lkr'] ? e(App\Support\Money::format((int)$item['total_lkr'])) : '—' ?></td>
        <td><span class="a-pill <?= e($item['status']) ?>"><?= e($item['status']) ?></span></td>
        <td><?= e(date('j M, H:i', strtotime($item['created_at'] . ' UTC'))) ?></td>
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
