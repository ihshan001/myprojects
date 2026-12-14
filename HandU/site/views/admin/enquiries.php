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
        // A different question from "who is waiting": who still owes money.
        $segments['owing'] = 'Still owed';
      ?>
      <?php foreach ($segments as $key => $label): ?>
      <a href="<?= e(url('admin/enquiries?' . http_build_query(array_filter($base + ['status' => $key],
              static fn($v) => $v !== '')))) ?>"
         <?= $status === $key ? 'aria-current="page"' : '' ?>><?= e($label) ?><?php
           if ($key !== '' && (int)($counts[$key] ?? 0) > 0): ?> <em class="a-segn"><?= (int)$counts[$key] ?></em><?php endif ?></a>
      <?php endforeach ?>
    </nav>
  </div>

  <?php
    /**
     * A list of people, not a table of columns.
     *
     * The old table asked the reader to assemble the story across eight cells,
     * then leave the row to do anything about it. Each row here is one person:
     * who they are, what they asked for, how long they have left, and the two
     * things the office actually does — ring them, or open the booking.
     */
    $holdHours = App\Support\Settings::int('hold_hours', 24);
  ?>
  <div class="a-list">
    <?php foreach ($result['items'] as $item):
        $left = hold_hours_left((string)$item['created_at'], $holdHours);
        $pending = ($item['status'] ?? '') === 'new';
        $urgent = $pending && !empty($item['package_date_id']) && $left < 6;
        $party = json_decode((string)($item['party_json'] ?: '{}'), true) ?: [];
    ?>
    <article class="a-item <?= $pending ? 'is-pending' : '' ?> <?= $urgent ? 'is-urgent' : '' ?>">
      <div class="a-item-main">
        <div class="a-item-who">
          <a class="a-item-name" href="<?= e(url('admin/enquiry/' . (int)$item['id'])) ?>"><?= e($item['name']) ?></a>
          <span class="a-pill <?= e($item['status']) ?>"><?= e(status_label((string)$item['status'])) ?></span>
          <?php if ($pending && !empty($item['package_date_id'])): ?>
          <span class="a-item-clock <?= $urgent ? 'is-urgent' : '' ?>">
            <?= $left < 1 ? 'seats released' : e(hold_span((string)$item['created_at'], $holdHours)) . ' to reply' ?>
          </span>
          <?php endif ?>
        </div>
        <p class="a-item-what">
          <?php if ($item['package_name']): ?>
          <b><?= e($item['package_name']) ?></b>
          <?php if ($item['depart_date']): ?> · departs <?= e(date('j M Y', strtotime($item['depart_date']))) ?><?php endif ?>
          <?php if ($party): ?> · <?= e(party_words($party)) ?><?php endif ?>
          <?php else: ?>
          <?= e(['booking' => 'Booking request', 'contact' => 'Message', 'custom' => 'Custom trip'][$item['kind']] ?? 'Enquiry') ?>
          <?php endif ?>
          <?php if ($item['total_lkr']): ?> · <b><?= e(App\Support\Money::format((int)$item['total_lkr'])) ?></b><?php endif ?>
        </p>
        <?php
          // Only where it is worth saying: a booking whose money arrived in
          // full needs no line, and a request with no price cannot be paid.
          $owed = (int)($item['total_lkr'] ?? 0) - (int)($item['paid_lkr'] ?? 0);
          if ((int)($item['paid_lkr'] ?? 0) > 0 || ($owed > 0 && in_array($item['status'], ['booked', 'contacted'], true))):
        ?>
        <p class="a-item-money">
          <?php if ((int)($item['paid_lkr'] ?? 0) > 0): ?>
          <span class="a-paid"><?= e(App\Support\Money::format((int)$item['paid_lkr'])) ?> received</span>
          <?php endif ?>
          <?php if ($owed > 0 && in_array($item['status'], ['booked', 'contacted'], true)): ?>
          <span class="a-owed"><?= e(App\Support\Money::format($owed)) ?> still owed</span>
          <?php endif ?>
        </p>
        <?php endif ?>
        <p class="a-item-meta">
          <?= e($item['reference']) ?> · <?= e(date('j M, H:i', strtotime($item['created_at'] . ' UTC'))) ?> UTC
          <?php if ($item['notes'] !== ''): ?>
          <span class="a-item-note">“<?= e(substr($item['notes'], 0, 90)) ?><?= strlen($item['notes']) > 90 ? '…' : '' ?>”</span>
          <?php endif ?>
        </p>
      </div>
      <div class="a-item-do">
        <?php if (($item['phone'] ?? '') !== ''): ?>
        <a class="a-iconbtn a-iconbtn-dark" href="tel:+<?= e(phone_e164($item['phone'])) ?>"
           title="Ring <?= e($item['name']) ?>" aria-label="Ring <?= e($item['name']) ?>"><?= icon('PhoneCall', 17) ?></a>
        <a class="a-iconbtn a-iconbtn-dark" target="_blank" rel="noreferrer"
           href="https://wa.me/<?= e(phone_e164($item['phone'])) ?>"
           title="WhatsApp <?= e($item['name']) ?>" aria-label="WhatsApp <?= e($item['name']) ?>"><?= icon('WhatsApp', 17) ?></a>
        <?php endif ?>
        <a class="a-btn small" href="<?= e(url('admin/enquiry/' . (int)$item['id'])) ?>">Open</a>
      </div>
    </article>
    <?php endforeach ?>

    <?php if (!$result['items']): ?>
    <div class="a-empty">
      <?php if ($search !== '' || $kind !== '' || $status !== ''): ?>
      <b>Nothing matches those filters.</b>
      <p class="a-note"><a href="<?= e(url('admin/enquiries')) ?>">Clear them</a> to see everything.</p>
      <?php else: ?>
      <b>No bookings or messages yet.</b>
      <p class="a-note">When someone books on the website they arrive here within seconds. You can also
        <a href="<?= e(url('admin/booking/new')) ?>">take a booking by phone</a> — it goes on the same
        departure and counts the same seats.</p>
      <?php endif ?>
    </div>
    <?php endif ?>
  </div>

  <?php if ($result['pages'] > 1): ?>
  <div class="a-actions">
    <?php for ($p = 1; $p <= $result['pages']; $p++): ?>
    <a class="a-btn <?= $p === $result['page'] ? '' : 'ghost' ?> small"
       href="<?= e($keep(['page' => $p])) ?>"><?= $p ?></a>
    <?php endfor ?>
  </div>
  <?php endif ?>
</div>
