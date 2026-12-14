<?php
/**
 * The request list: bookings, messages and custom-trip requests in one table.
 *
 * `kind` narrows it — the nav's Bookings item is this same screen with
 * `kind=booking` — and the filter keeps that narrowing when you change status,
 * search or page, so the tab you are on never silently widens.
 *
 * @var array  $result
 * @var array  $counts
 * @var string $status
 * @var string $search
 * @var string $kind
 */
$kind = $kind ?? '';
$keep = static fn(array $extra): string => url('admin/enquiries?' . http_build_query(array_merge(
    array_filter(['kind' => $kind, 'status' => $status, 'q' => $search]),
    $extra
)));
?>
<div class="a-card">
  <div class="a-head" style="margin-bottom:12px">
    <a class="a-btn" href="<?= e(url('admin/booking/new')) ?>">+ Take a booking</a>
    <form method="get" style="display:flex;gap:8px;flex-wrap:wrap">
      <?php if ($kind !== ''): ?><input type="hidden" name="kind" value="<?= e($kind) ?>"><?php endif ?>
      <input class="a-input" style="width:220px" name="q" value="<?= e($search) ?>" placeholder="Name, phone, reference…">
      <select class="a-select" style="width:150px" name="status">
        <option value="">All statuses</option>
        <?php foreach (['new', 'contacted', 'booked', 'lost', 'expired'] as $option): ?>
        <option value="<?= $option ?>" <?= $status === $option ? 'selected' : '' ?>>
          <?= e(status_label($option)) ?> (<?= (int)($counts[$option] ?? 0) ?>)</option>
        <?php endforeach ?>
      </select>
      <button class="a-btn" type="submit">Filter</button>
      <?php if ($status !== '' || $search !== ''): ?>
      <a class="a-btn ghost" href="<?= e(url('admin/enquiries' . ($kind !== '' ? '?kind=' . $kind : ''))) ?>">Clear</a>
      <?php endif ?>
    </form>
    <form method="post"><?= csrf_field() ?>
      <input type="hidden" name="action" value="export">
      <button class="a-btn ghost" type="submit">Export CSV</button></form>
  </div>

  <table class="a-table">
    <thead><tr><th>Reference</th><th>Name</th><th>Contact</th><th>Type</th><th>Package</th><th>Total</th><th>Status</th><th>Received</th></tr></thead>
    <tbody>
      <?php foreach ($result['items'] as $item): ?>
      <tr>
        <td data-label="Reference"><a href="<?= e(url('admin/enquiry/' . $item['id'])) ?>"><?= e($item['reference']) ?></a></td>
        <td data-label="Name"><?= e($item['name']) ?></td>
        <td data-label="Contact"><?= e($item['phone']) ?><br><small style="color:#6b7280"><?= e($item['email']) ?></small></td>
        <td data-label="Type"><?= e(['booking' => 'Booking', 'contact' => 'Message', 'custom' => 'Custom trip'][$item['kind']] ?? ucfirst((string)$item['kind'])) ?></td>
        <td data-label="Package"><?= e($item['package_name'] ?? '—') ?><?= $item['depart_date'] ? '<br><small style="color:#6b7280">departs ' . e(date('j M Y', strtotime($item['depart_date']))) . '</small>' : '' ?></td>
        <td data-label="Total"><?= $item['total_lkr'] ? e(App\Support\Money::format((int)$item['total_lkr'])) : '—' ?></td>
        <td data-label="Status"><span class="a-pill <?= e($item['status']) ?>"><?= e(status_label((string)$item['status'])) ?></span></td>
        <td data-label="Received"><?= e(date('j M, H:i', strtotime($item['created_at'] . ' UTC'))) ?>
            <?php if (($item['status'] ?? '') === 'new' && !empty($item['package_date_id'])): ?>
            <br><small style="color:<?= hold_hours_left((string)$item['created_at'], App\Support\Settings::int('hold_hours', 24)) < 6 ? '#b45309' : '#6b7280' ?>">
              <?= e(hold_span((string)$item['created_at'], App\Support\Settings::int('hold_hours', 24))) ?> left</small>
            <?php endif ?></td>
      </tr>
      <?php endforeach ?>
      <?php if (!$result['items']): ?>
      <tr><td colspan="8" class="a-note">
        <?php if ($search !== '' || $kind !== '' || $status !== ''): ?>
        Nothing matches those filters. <a href="<?= e(url('admin/enquiries')) ?>">Clear them</a> to see everything.
        <?php else: ?>
        <b>No bookings or messages yet.</b>
        When someone books on the website they arrive here within seconds. You can also
        <a href="<?= e(url('admin/booking/new')) ?>">take a booking by phone</a> —
        it goes on the same departure and counts the same seats.
        <?php endif ?>
      </td></tr>
      <?php endif ?>
    </tbody>
  </table>

  <?php if ($result['pages'] > 1): ?>
  <div class="a-actions">
    <?php for ($p = 1; $p <= $result['pages']; $p++): ?>
    <a class="a-btn <?= $p === $result['page'] ? '' : 'ghost' ?> small"
       href="<?= e($keep(['page' => $p])) ?>"><?= $p ?></a>
    <?php endfor ?>
  </div>
  <?php endif ?>
</div>
