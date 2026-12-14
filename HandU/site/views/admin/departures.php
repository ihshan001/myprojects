<?php
/**
 * One package's departure schedule: a quick overview, a month calendar, and
 * expandable date cards where each date can be managed without deciphering a
 * table. All controls remain ordinary forms and work without JavaScript.
 *
 * @var array  $package
 * @var array  $dates      all dates for this package, soonest first
 * @var array  $calendar   ['label', 'year', 'month', 'cells', 'days']
 * @var array  $byDay      day-of-month => [date row, …]
 * @var string $prev       previous month, 'YYYY-MM'
 * @var string $next       next month, 'YYYY-MM'
 * @var array  $passengers date id => active booking rows
 */
$today = gmdate('Y-m-d');
$datesOnSale = 0;
$placesOnSale = 0;
$activeBookings = 0;
$lowDates = 0;
foreach ($dates as $dateRow) {
    $left = (int)$dateRow['seats_left'];
    $isOnSale = (int)$dateRow['is_open'] === 1 && $dateRow['depart_date'] >= $today && $left > 0;
    if ($isOnSale) {
        $datesOnSale++;
        $placesOnSale += $left;
        if ($left <= 5) { $lowDates++; }
    }
    $activeBookings += (int)($dateRow['bookings'] ?? 0);
}
$packagePrice = (int)$package['price_sar'];
?>

<div class="a-schedule-head">
  <div>
    <a class="a-schedule-back" href="<?= e(url('admin/departures')) ?>"><?= icon('ChevronLeft', 15) ?> All departure dates</a>
    <p class="a-dep-eyebrow">Package schedule</p>
    <h2><?= e($package['name']) ?></h2>
    <p class="a-note">Manage departure dates, seats, group size and each date's price.</p>
  </div>
  <div class="a-actions">
    <a class="a-btn" href="#add-date"><?= icon('Plus', 16) ?> Add departure dates</a>
    <a class="a-btn ghost" href="<?= e(url('admin/package/' . (int)$package['id'])) ?>">Edit package</a>
  </div>
</div>

<div class="a-dep-stats">
  <div class="a-dep-stat"><span>Dates on sale</span><b><?= $datesOnSale ?></b></div>
  <div class="a-dep-stat"><span>Places available to book</span><b><?= $placesOnSale ?></b></div>
  <div class="a-dep-stat"><span>Active bookings</span><b><?= $activeBookings ?></b></div>
  <div class="a-dep-stat<?= $lowDates > 0 ? ' is-attention' : '' ?>"><span>Filling fast</span><b><?= $lowDates ?></b></div>
</div>

<details class="a-card a-add-dates" id="add-date" data-open-on-hash <?= $dates ? '' : 'open' ?>>
  <summary class="a-add-summary">
    <span class="a-add-icon"><?= icon('CalendarDays', 20) ?></span>
    <span><b>Add departure dates</b><small>Add one date or set up a repeating run of four.</small></span>
    <span class="a-add-toggle">Open</span>
  </summary>
  <form method="post" class="a-add-form">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="add">
    <div class="a-add-fields">
      <div class="a-field">
        <label class="a-label" for="d-date">First departure</label>
        <input class="a-input" id="d-date" type="date" name="depart_date" required min="<?= $today ?>">
        <p class="a-note">Choose the first day the group leaves.</p>
      </div>
      <div class="a-field">
        <label class="a-label" for="d-repeat">How often?</label>
        <select class="a-select" id="d-repeat" name="repeat">
          <option value="1">Just this date</option>
          <option value="7">Every week · four dates</option>
          <option value="14">Every two weeks · four dates</option>
          <option value="30">Every 30 days · four dates</option>
        </select>
        <p class="a-note">Existing dates are skipped, never replaced.</p>
      </div>
      <div class="a-field">
        <label class="a-label" for="d-seats">Seats available for sale</label>
        <input class="a-input" id="d-seats" type="number" name="seats_total" value="24" min="1" max="65535" required>
        <p class="a-note">Places customers can reserve online.</p>
      </div>
      <div class="a-field">
        <label class="a-label" for="d-group">Expected group size</label>
        <input class="a-input" id="d-group" type="number" name="group_size" value="<?= (int)$package['group_size'] ?>" min="1" max="65535" required>
        <p class="a-note">Your planned number of travellers for this group.</p>
      </div>
    </div>
    <div class="a-add-footer">
      <p class="a-note">Each new date starts open for booking. You can change the price or close sales later.</p>
      <button class="a-btn" type="submit"><?= icon('Plus', 16) ?> Add date<?= 's' ?></button>
    </div>
  </form>
</details>

<div class="a-card a-calendar-card">
  <div class="a-calendar-head">
    <div>
      <p class="a-dep-eyebrow">Month view</p>
      <h2><?= e($calendar['label']) ?></h2>
      <p class="a-note">Select a departure chip to jump to its controls below.</p>
    </div>
    <div class="a-calendar-nav">
      <a class="a-btn ghost small" href="<?= e(url('admin/departures/' . (int)$package['id'] . '?month=' . $prev)) ?>" aria-label="Previous month"><?= icon('ChevronLeft', 16) ?></a>
      <a class="a-btn ghost small" href="<?= e(url('admin/departures/' . (int)$package['id'])) ?>">This month</a>
      <a class="a-btn ghost small" href="<?= e(url('admin/departures/' . (int)$package['id'] . '?month=' . $next)) ?>" aria-label="Next month"><?= icon('ChevronRight', 16) ?></a>
    </div>
  </div>

  <div class="a-cal" aria-label="Departure dates in <?= e($calendar['label']) ?>">
    <?php foreach (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as $weekday): ?>
    <div class="a-cal-head"><?= e($weekday) ?></div>
    <?php endforeach ?>

    <?php foreach ($calendar['cells'] as $day): ?>
    <?php if ($day === null): ?>
    <div class="a-cal-day is-blank" aria-hidden="true"></div>
    <?php else:
        $entries = $byDay[$day] ?? [];
        $state = '';
        $titles = [];
        foreach ($entries as $entry) {
            $left = (int)$entry['seats_left'];
            $open = (int)$entry['is_open'] === 1;
            $past = $entry['depart_date'] < $today;
            $titles[] = $past ? 'Past departure' : ($left . ' places left' . (!$open ? ' · sales closed' : ''));
            $nextState = $past ? 'closed' : (!$open ? 'closed' : ($left < 1 ? 'sold' : ($left <= 5 ? 'low' : 'open')));
            if ($state === '' || $nextState === 'closed' || ($nextState === 'sold' && $state !== 'closed')
                || ($nextState === 'low' && in_array($state, ['open', ''], true))) {
                $state = $nextState;
            }
        }
        $iso = sprintf('%04d-%02d-%02d', $calendar['year'], $calendar['month'], $day);
        $isToday = $iso === $today;
        $dayClass = 'a-cal-day' . ($state === '' ? '' : ' is-' . $state) . ($isToday ? ' is-today' : '');
    ?>
    <div class="<?= e($dayClass) ?>" <?= $entries ? 'title="' . e(implode(' | ', $titles)) . '"' : '' ?>>
      <span class="a-cal-num"><?= $day ?></span>
      <?php foreach ($entries as $entry):
          $left = (int)$entry['seats_left'];
          $open = (int)$entry['is_open'] === 1;
          $past = $entry['depart_date'] < $today;
          $chipState = $past ? 'past' : (!$open ? 'closed' : ($left < 1 ? 'sold' : ($left <= 5 ? 'low' : 'open')));
          $chipText = $past ? 'Past' : (!$open ? 'Closed' : ($left < 1 ? 'Sold' : $left . ' left'));
          $entryDate = strtotime($entry['depart_date'] . ' 00:00:00 UTC');
      ?>
      <a class="a-cal-chip<?= $open && !$past ? '' : ' is-off' ?>"
         href="#d-<?= (int)$entry['id'] ?>"
         aria-label="<?= e(date('l j F Y', $entryDate) . ' — ' . $chipText) ?>"
         title="<?= e($chipText) ?>">
        <?php if (!$past && $open && $left > 0): ?><b><?= $left ?></b> left<?php else: ?><?= e($chipText) ?><?php endif ?>
      </a>
      <?php endforeach ?>
    </div>
    <?php endif ?>
    <?php endforeach ?>
  </div>

  <div class="a-legend">
    <span><i class="a-legend-dot is-open"></i> On sale</span>
    <span><i class="a-legend-dot is-low"></i> Five or fewer places left</span>
    <span><i class="a-legend-dot is-sold"></i> Sold out</span>
    <span><i class="a-legend-dot is-closed"></i> Sales closed or past</span>
  </div>
</div>

<div class="a-card a-date-list-card">
  <div class="a-date-list-head">
    <div>
      <p class="a-dep-eyebrow">The full schedule</p>
      <h2>Departure dates <span><?= count($dates) ?></span></h2>
      <p class="a-note">Open a date to change its price, places or booking status.</p>
    </div>
  </div>

  <?php if ($dates): ?>
  <div class="a-date-list">
    <?php foreach ($dates as $date):
        $dateId = (int)$date['id'];
        $left = (int)$date['seats_left'];
        $total = (int)$date['seats_total'];
        $open = (int)$date['is_open'] === 1;
        $past = $date['depart_date'] < $today;
        $state = $past ? 'past' : (!$open ? 'closed' : ($left < 1 ? 'sold' : ($left <= 5 ? 'low' : 'open')));
        $label = $past ? 'Past departure' : (!$open ? 'Sales closed' : ($left < 1 ? 'Sold out' : ($left <= 5 ? 'Filling fast' : 'On sale')));
        $allocated = max(0, $total - $left);
        $fill = $total > 0 ? min(100, (int)round($allocated * 100 / $total)) : 0;
        $timestamp = strtotime($date['depart_date'] . ' 00:00:00 UTC');
        $onBoard = $passengers[$dateId] ?? [];
        $linkedBookings = (int)($date['linked_bookings'] ?? $date['bookings'] ?? 0);
        $overridePrice = (int)($date['price_override_sar'] ?? 0);
        $effectivePrice = $overridePrice > 0 ? $overridePrice : $packagePrice;
    ?>
    <details class="a-date-card" id="d-<?= $dateId ?>" data-date-card>
      <summary class="a-date-summary">
        <span class="a-date-badge"><small><?= e(date('M', $timestamp)) ?></small><b><?= e(date('j', $timestamp)) ?></b><small><?= e(date('D', $timestamp)) ?></small></span>
        <span class="a-date-title">
          <b><?= e(date('l j F Y', $timestamp)) ?></b>
          <small>Group plan: <?= (int)$date['group_size'] ?> travellers</small>
        </span>
        <span class="a-date-space">
          <span class="a-date-space-top"><b><?= $left ?> places left</b><small>of <?= $total ?></small></span>
          <span class="a-date-meter" role="progressbar" aria-label="Places no longer for sale" aria-valuemin="0" aria-valuemax="<?= max(1, $total) ?>" aria-valuenow="<?= min($total, $allocated) ?>"><i class="is-<?= e($state) ?>" style="width:<?= $fill ?>%"></i></span>
          <small><?= $allocated ?> places allocated<?php if ((int)$date['seats_held'] > 0): ?> · <?= (int)$date['seats_held'] ?> on hold<?php endif ?></small>
        </span>
        <span class="a-date-booking-count"><b><?= (int)$date['bookings'] ?></b><small>active booking<?= (int)$date['bookings'] === 1 ? '' : 's' ?></small></span>
        <span class="a-date-state is-<?= e($state) ?>"><?= e($label) ?></span>
        <span class="a-date-chevron"><?= icon('ChevronDown', 17) ?></span>
      </summary>

      <div class="a-date-body">
        <div class="a-date-facts">
          <div><span>Price for this date</span><b>SAR <?= number_format($effectivePrice) ?></b><small><?= $overridePrice > 0 ? 'Special date price' : 'Using package price' ?></small></div>
          <div><span>Places still for sale</span><b><?= $left ?> of <?= $total ?></b><small><?= (int)$date['seats_held'] ?> held for unconfirmed requests</small></div>
          <div><span>Bookings</span><b><?= (int)$date['bookings'] ?></b><small><?= $linkedBookings ?> linked booking record<?= $linkedBookings === 1 ? '' : 's' ?></small></div>
        </div>

        <div class="a-date-edit-grid">
          <form method="post" class="a-date-action">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="price">
            <input type="hidden" name="date_id" value="<?= $dateId ?>">
            <label class="a-label" for="price-<?= $dateId ?>">Change this date's price</label>
            <div class="a-date-input-line">
              <input class="a-input" id="price-<?= $dateId ?>" type="number" name="price_override_sar" min="0" max="4294967295"
                     value="<?= $overridePrice > 0 ? $overridePrice : '' ?>" placeholder="Package price">
              <button class="a-btn ghost small" type="submit">Save price</button>
            </div>
            <p class="a-note">In Saudi riyals. Leave blank to use the package price (SAR <?= number_format($packagePrice) ?>).</p>
          </form>

          <form method="post" class="a-date-action">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="capacity">
            <input type="hidden" name="date_id" value="<?= $dateId ?>">
            <label class="a-label" for="capacity-<?= $dateId ?>">Update seats and group plan</label>
            <div class="a-date-capacity-fields">
              <label><span>Total seats for sale</span><input class="a-input" id="capacity-<?= $dateId ?>" type="number" name="seats_total" min="<?= max(1, $allocated) ?>" max="65535" value="<?= $total ?>" required></label>
              <label><span>Expected group size</span><input class="a-input" type="number" name="group_size" min="1" max="65535" value="<?= (int)$date['group_size'] ?>" required></label>
            </div>
            <p class="a-note">At least <?= $allocated ?> places are already taken or held, so the total cannot go below that.</p>
            <button class="a-btn ghost small" type="submit">Save capacity</button>
          </form>

          <form method="post" class="a-date-action">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="offline">
            <input type="hidden" name="date_id" value="<?= $dateId ?>">
            <label class="a-label" for="offline-<?= $dateId ?>">Record seats sold by phone</label>
            <div class="a-date-input-line">
              <input class="a-input" id="offline-<?= $dateId ?>" type="number" name="seats" value="1" min="1" max="<?= max(1, $left) ?>" required>
              <button class="a-btn ghost small" type="submit" <?= $left < 1 || $past ? 'disabled' : '' ?>>Record sale</button>
            </div>
            <p class="a-note">These places are immediately removed from online availability.</p>
          </form>
        </div>

        <div class="a-date-management">
          <?php if (!$past): ?>
          <form method="post">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="close">
            <input type="hidden" name="date_id" value="<?= $dateId ?>">
            <button class="a-btn <?= $open ? 'ghost' : '' ?> small" type="submit"><?= $open ? 'Close sales for this date' : 'Reopen sales for this date' ?></button>
          </form>
          <?php else: ?>
          <span class="a-note">This departure has passed; it is kept here as a record.</span>
          <?php endif ?>

          <?php if ($onBoard): ?>
          <details class="a-passengers">
            <summary><?= count($onBoard) ?> active booking<?= count($onBoard) === 1 ? '' : 's' ?> · view names and contact details</summary>
            <ul>
              <?php foreach ($onBoard as $person): ?>
              <li>
                <span><a href="<?= e(url('admin/enquiry/' . (int)$person['id'])) ?>"><b><?= e($person['name']) ?></b></a>
                  <small><?= e($person['phone']) ?> · <?= e($person['reference']) ?></small></span>
                <span class="a-pill <?= e($person['status']) ?>"><?= e(status_label((string)$person['status'])) ?></span>
              </li>
              <?php endforeach ?>
            </ul>
            <a class="a-btn ghost small" href="<?= e(url('admin/departure/' . (int)$package['id'] . '/' . $dateId . '/print')) ?>" target="_blank" rel="noreferrer">Print traveller list</a>
          </details>
          <?php elseif ($linkedBookings > 0): ?>
          <p class="a-note">There are older booking records linked to this date.</p>
          <?php endif ?>

          <?php if ($linkedBookings > 0): ?>
          <p class="a-date-protect">This date has booking records attached. Close sales instead of removing it, so their travel details stay connected.</p>
          <?php else: ?>
          <form method="post" onsubmit="return confirm('Remove this departure date? This cannot be undone.')">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="delete">
            <input type="hidden" name="date_id" value="<?= $dateId ?>">
            <button class="a-btn danger small" type="submit">Remove date</button>
          </form>
          <?php endif ?>
        </div>
      </div>
    </details>
    <?php endforeach ?>
  </div>
  <?php else: ?>
  <div class="a-empty a-date-empty">
    <span class="a-dep-empty-icon"><?= icon('CalendarDays', 28) ?></span>
    <b>No departure dates yet</b>
    <p class="a-note">Add the first date above. You can choose one date or a repeating run.</p>
    <a class="a-btn small" href="#add-date">Add the first date</a>
  </div>
  <?php endif ?>
</div>

<style>
  .a-schedule-head { display: flex; flex-wrap: wrap; gap: 14px; align-items: end; justify-content: space-between; margin-bottom: 16px; }
  .a-schedule-head h2 { margin: 2px 0 0; font-size: clamp(21px, 2.5vw, 29px); letter-spacing: -.025em; }
  .a-schedule-back { display: inline-flex; align-items: center; gap: 3px; margin-bottom: 14px; color: #0c6b4f; text-decoration: none; font-size: 12px; font-weight: 650; }
  .a-schedule-head .a-dep-eyebrow { margin-bottom: 2px; }
  .a-schedule-head .a-actions { margin: 0; }
  .a-dep-eyebrow { margin: 0 0 4px; color: #0c6b4f; text-transform: uppercase; letter-spacing: .1em; font-size: 10.5px; font-weight: 750; }
  .a-dep-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 0 0 14px; }
  .a-dep-stat { display: grid; gap: 4px; padding: 13px 15px; border: 1px solid rgba(0,0,0,.08); border-radius: 12px; background: #fff; }
  .a-dep-stat span { color: #6b7280; font-size: 11px; font-weight: 650; }
  .a-dep-stat b { font-size: 23px; line-height: 1.1; font-variant-numeric: tabular-nums; }
  .a-dep-stat.is-attention { background: #fff8e8; border-color: #f0d794; }
  .a-dep-stat.is-attention b { color: #a16207; }
  .a-add-dates { padding: 0; overflow: hidden; }
  .a-add-summary { display: flex; align-items: center; gap: 12px; padding: 15px 18px; cursor: pointer; list-style: none; }
  .a-add-summary::-webkit-details-marker { display: none; }
  .a-add-icon { display: grid; place-items: center; width: 40px; height: 40px; flex: 0 0 auto; border-radius: 12px; color: #0c6b4f; background: #eaf5ef; }
  .a-add-summary > span:nth-child(2) { display: grid; gap: 3px; flex: 1 1 auto; }
  .a-add-summary b { font-size: 14px; }
  .a-add-summary small { color: #6b7280; font-size: 12px; }
  .a-add-toggle { padding: 5px 10px; border: 1px solid rgba(0,0,0,.1); border-radius: 999px; color: #0c6b4f; font-size: 11px; font-weight: 650; }
  .a-add-dates[open] .a-add-toggle { display: none; }
  .a-add-form { padding: 0 18px 18px; border-top: 1px solid rgba(0,0,0,.07); }
  .a-add-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 16px; padding-top: 14px; }
  .a-add-fields .a-field { margin: 0; }
  .a-add-footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-top: 12px; }
  .a-add-footer .a-note { max-width: 55ch; }
  .a-calendar-card { margin-top: 14px; }
  .a-calendar-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
  .a-calendar-head h2 { margin: 0; font-size: 19px; }
  .a-calendar-head .a-note { margin-top: 3px; }
  .a-calendar-nav { display: flex; gap: 6px; }
  .a-cal { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
  .a-cal-head { padding: 4px 6px; font-size: 10.5px; font-weight: 650; letter-spacing: .07em; text-transform: uppercase; color: #6b7280; text-align: center; }
  .a-cal-day { position: relative; min-height: 68px; padding: 6px; border: 1px solid rgba(0,0,0,.07); border-radius: 9px; background: #fff; display: flex; flex-direction: column; gap: 4px; }
  .a-cal-day.is-blank { border: 0; background: none; }
  .a-cal-day.is-open { background: #f2fbf5; border-color: #bfe6cd; }
  .a-cal-day.is-low { background: #fff8e6; border-color: #f2dca4; }
  .a-cal-day.is-sold { background: #fdeeee; border-color: #f3c4c4; }
  .a-cal-day.is-closed { background: #f4f5f6; border-color: #dfe1e4; }
  .a-cal-day.is-today .a-cal-num { background: #0c6b4f; color: #fff; }
  .a-cal-num { display: inline-grid; place-items: center; width: 21px; height: 21px; border-radius: 99px; font-size: 11.5px; font-weight: 650; color: #374151; }
  .a-cal-chip { display: block; width: 100%; padding: 3px 5px; border: 0; border-radius: 5px; background: #0c6b4f; color: #fff; font-size: 10px; line-height: 1.3; text-decoration: none; }
  .a-cal-chip:hover { filter: brightness(1.08); }
  .a-cal-chip:focus-visible { outline: 2px solid #0c6b4f; outline-offset: 2px; }
  .a-cal-chip.is-off { background: #9ca3af; }
  .a-cal-chip b { font-weight: 750; }
  .a-legend { display: flex; flex-wrap: wrap; gap: 8px 14px; margin-top: 13px; color: #6b7280; font-size: 11.5px; }
  .a-legend span { display: inline-flex; align-items: center; gap: 5px; }
  .a-legend-dot { display: inline-block; width: 9px; height: 9px; border-radius: 99px; background: #9ca3af; }
  .a-legend-dot.is-open { background: #16a34a; }
  .a-legend-dot.is-low { background: #d97706; }
  .a-legend-dot.is-sold { background: #dc2626; }
  .a-date-list-card { margin-top: 14px; }
  .a-date-list-head { margin-bottom: 12px; }
  .a-date-list-head h2 { margin: 0; font-size: 18px; }
  .a-date-list-head h2 span { display: inline-block; min-width: 25px; margin-left: 4px; padding: 2px 7px; border-radius: 99px; background: #f1f0ee; color: #57534e; font-size: 11px; vertical-align: 2px; text-align: center; }
  .a-date-list-head .a-note { margin-top: 3px; }
  .a-date-list { display: grid; gap: 9px; }
  .a-date-card { border: 1px solid rgba(0,0,0,.09); border-radius: 13px; background: #fff; overflow: hidden; scroll-margin-top: 78px; }
  .a-date-card:hover, .a-date-card:target { border-color: rgba(12,107,79,.35); }
  .a-date-summary { display: grid; grid-template-columns: 52px minmax(145px, 1fr) minmax(155px, 1.15fr) 65px auto 18px; gap: 12px; align-items: center; padding: 11px 13px; cursor: pointer; list-style: none; }
  .a-date-summary::-webkit-details-marker { display: none; }
  .a-date-badge { display: grid; justify-items: center; align-content: center; min-height: 58px; border-radius: 9px; background: #f4f1ea; font-variant-numeric: tabular-nums; }
  .a-date-badge small { color: #0c6b4f; font-size: 9px; font-weight: 750; text-transform: uppercase; }
  .a-date-badge b { font-size: 21px; line-height: 1.05; }
  .a-date-title { display: grid; gap: 3px; min-width: 0; }
  .a-date-title b { font-size: 13px; }
  .a-date-title small { color: #78716c; font-size: 10.5px; }
  .a-date-space { display: grid; gap: 3px; min-width: 0; }
  .a-date-space-top { display: flex; justify-content: space-between; gap: 6px; align-items: baseline; }
  .a-date-space-top b { font-size: 12px; }
  .a-date-space-top small, .a-date-space > small { color: #78716c; font-size: 10px; }
  .a-date-meter { display: block; height: 5px; overflow: hidden; border-radius: 999px; background: #e7e5e4; }
  .a-date-meter i { display: block; height: 100%; border-radius: inherit; background: #2f855a; }
  .a-date-meter i.is-low { background: #d97706; }
  .a-date-meter i.is-sold { background: #dc2626; }
  .a-date-meter i.is-closed, .a-date-meter i.is-past { background: #9ca3af; }
  .a-date-booking-count { display: grid; justify-items: center; gap: 1px; text-align: center; }
  .a-date-booking-count b { font-size: 17px; font-variant-numeric: tabular-nums; }
  .a-date-booking-count small { color: #78716c; font-size: 9px; }
  .a-date-state { padding: 5px 8px; border-radius: 999px; font-size: 10px; font-weight: 700; white-space: nowrap; }
  .a-date-state.is-open { color: #166534; background: #e9f8ee; }
  .a-date-state.is-low { color: #92400e; background: #fff3cd; }
  .a-date-state.is-sold { color: #991b1b; background: #fee2e2; }
  .a-date-state.is-closed, .a-date-state.is-past { color: #57534e; background: #f1f0ee; }
  .a-date-chevron { display: grid; place-items: center; color: #78716c; transition: transform .15s ease; }
  .a-date-card[open] .a-date-chevron { transform: rotate(180deg); }
  .a-date-body { padding: 0 14px 14px; border-top: 1px solid rgba(0,0,0,.07); }
  .a-date-facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; padding: 12px 0; }
  .a-date-facts > div { display: grid; gap: 3px; padding: 10px; border-radius: 9px; background: #f8f7f4; }
  .a-date-facts span, .a-date-facts small { color: #78716c; font-size: 10px; }
  .a-date-facts b { font-size: 13px; font-variant-numeric: tabular-nums; }
  .a-date-edit-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 9px; }
  .a-date-action { display: grid; align-content: start; gap: 7px; padding: 12px; border: 1px solid rgba(0,0,0,.08); border-radius: 10px; background: #fff; }
  .a-date-action .a-label { margin: 0; font-size: 11.5px; }
  .a-date-input-line { display: flex; gap: 6px; align-items: center; }
  .a-date-input-line .a-input { min-width: 0; flex: 1 1 80px; }
  .a-date-input-line .a-btn { white-space: nowrap; }
  .a-date-capacity-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
  .a-date-capacity-fields label { display: grid; gap: 4px; color: #57534e; font-size: 10.5px; }
  .a-date-management { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; padding-top: 10px; border-top: 1px solid rgba(0,0,0,.07); }
  .a-date-management form { margin: 0; }
  .a-date-protect { flex: 1 1 240px; margin: 0; padding: 8px 10px; border-radius: 8px; color: #57534e; background: #f4f1ea; font-size: 11px; }
  .a-passengers { flex: 1 1 260px; min-width: 0; }
  .a-passengers > summary { cursor: pointer; color: #0c6b4f; font-size: 11.5px; font-weight: 650; }
  .a-passengers ul { display: grid; gap: 6px; margin: 8px 0; padding: 0; list-style: none; }
  .a-passengers li { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 8px; background: #f8f7f4; }
  .a-passengers li > span:first-child { display: grid; gap: 2px; }
  .a-passengers li a { color: #0c6b4f; text-decoration: none; }
  .a-passengers li small { color: #78716c; font-size: 10.5px; }
  .a-date-empty { margin-top: 12px; }
  .a-date-empty .a-btn { margin-top: 12px; }
  .a-empty a { color: #0c6b4f; }
  @media (max-width: 900px) {
    .a-date-summary { grid-template-columns: 48px minmax(130px, 1fr) minmax(135px, 1fr) 55px; }
    .a-date-state { grid-column: 2 / 4; grid-row: 2; justify-self: start; }
    .a-date-chevron { grid-column: 4; grid-row: 2; }
    .a-date-edit-grid { grid-template-columns: 1fr 1fr; }
  }
  @media (max-width: 640px) {
    .a-add-fields { grid-template-columns: 1fr; }
    .a-add-form { padding-right: 13px; padding-left: 13px; }
    .a-add-footer { align-items: stretch; }
    .a-add-footer .a-btn { justify-content: center; }
    .a-cal-head, .a-cal-day.is-blank { display: none; }
    .a-cal { grid-template-columns: 1fr; gap: 7px; }
    .a-cal-day { min-height: 0; flex-direction: row; align-items: center; gap: 9px; padding: 7px 9px; }
    .a-cal-day:not(:has(.a-cal-chip)) { display: none; }
    .a-cal-num { width: 22px; background: none; }
    .a-cal-day.is-today .a-cal-num { background: #0c6b4f; color: #fff; }
    .a-cal-chip { width: auto; padding: 4px 8px; }
    .a-date-summary { grid-template-columns: 45px minmax(0, 1fr) 56px 17px; gap: 8px; padding: 9px; }
    .a-date-title { grid-column: 2; grid-row: 1; }
    .a-date-space { grid-column: 2 / 4; grid-row: 2; }
    .a-date-booking-count { grid-column: 3; grid-row: 1; }
    .a-date-state { grid-column: 2 / 4; grid-row: 3; }
    .a-date-chevron { grid-column: 4; grid-row: 3; }
    .a-date-badge { grid-column: 1; grid-row: 1 / 4; }
    .a-date-facts { grid-template-columns: 1fr; }
    .a-date-edit-grid { grid-template-columns: 1fr; }
    .a-date-management { align-items: stretch; }
    .a-date-management > form, .a-date-management > form .a-btn { width: 100%; }
    .a-passengers { flex-basis: 100%; }
  }
</style>
