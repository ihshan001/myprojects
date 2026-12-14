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
  <?php /* The filter row is the first thing anybody touches, so it is one
           search box and one scrolling row of statuses rather than three
           controls fighting for the same line on a phone. */ ?>
  <div class="a-toolbar" style="margin-bottom:12px">
    <a class="a-btn" href="<?= e(url('admin/booking/new')) ?>"><?= icon('Plus', 16) ?> Take a booking</a>
    <form method="get" class="a-searchform">
      <?php if ($kind !== ''): ?><input type="hidden" name="kind" value="<?= e($kind) ?>"><?php endif ?>
      <?php if ($status !== ''): ?><input type="hidden" name="status" value="<?= e($status) ?>"><?php endif ?>
      <input class="a-input" name="q" value="<?= e($search) ?>" placeholder="Name, phone or booking number"
             aria-label="Search bookings">
      <button class="a-btn ghost" type="submit">Search</button>
    </form>
    <form method="post" class="a-inline"><?= csrf_field() ?>
      <input type="hidden" name="action" value="export">
      <button class="a-btn ghost" type="submit">Export</button></form>
  </div>

  <?php /* Status as a segmented row with its own counts: "Pending (2)" tells the
           office there is work before they read a single row. */ ?>
  <div class="a-segwrap">
    <nav class="a-seg" aria-label="Status">
      <?php
        $base = ['kind' => $kind, 'q' => $search];
        $segments = ['' => 'Everything'];
        foreach (['new', 'contacted', 'booked', 'lost'] as $option) {
            $segments[$option] = status_label($option);
        }
      ?>
      <?php foreach ($segments as $key => $label): ?>
      <a href="<?= e(url('admin/enquiries?' . http_build_query(array_filter($base + ['status' => $key],
              static fn($v) => $v !== '')))) ?>"
         <?= $status === $key ? 'aria-current="page"' : '' ?>><?= e($label) ?><?php
           if ($key !== '' && (int)($counts[$key] ?? 0) > 0): ?> <em class="a-segn"><?= (int)$counts[$key] ?></em><?php endif ?></a>
      <?php endforeach ?>
    </nav>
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
