<?php
/**
 * One package's departures: the calendar, the list, and adding a date.
 *
 * Three things the office does here, in the order it usually does them:
 *   1. See what is coming up — a month calendar with every date on it,
 *      colour-coded by how many places are left.
 *   2. Work a date — open or close it, mark seats sold by phone, change its
 *      price, delete it.
 *   3. Add a date — one, or a whole run of them, because a season goes out in
 *      weekly groups rather than one at a time.
 *
 * Every row carries its own form, so the page works with one button and no
 * JavaScript. The cells are labelled for the narrow layout, where a table row
 * becomes a card.
 *
 * @var array  $package
 * @var array  $dates      all dates for this package, soonest first
 * @var array  $calendar   ['label', 'year', 'month', 'cells', 'days']
 * @var array  $byDay      day-of-month => [date row, …]
 * @var string $prev       previous month, 'YYYY-MM'
 * @var string $next       next month, 'YYYY-MM'
 * @var int    $openCount
 * @var array  $passengers day-of => enquiries travelling that date
 */
?>
<div class="a-card">
  <div class="a-head" style="margin-bottom:14px">
    <h2 style="margin:0"><?= e($package['name']) ?></h2>
    <a class="a-btn ghost small" href="<?= e(url('admin/package/' . (int)$package['id'])) ?>">Edit package</a>
  </div>

  <div class="a-stats">
    <div class="a-stat"><b><?= (int)$openCount ?></b><span>Open dates</span></div>
    <div class="a-stat"><b><?= count($dates) ?></b><span>Dates on the calendar</span></div>
    <div class="a-stat"><b><?= (int)array_sum(array_column($dates, 'seats_left')) ?></b><span>Places left, all dates</span></div>
    <div class="a-stat"><b><?= (int)array_sum(array_column($dates, 'bookings')) ?></b><span>Bookings taken</span></div>
  </div>
</div>

<div class="a-card">
  <div class="a-head" style="margin-bottom:12px">
    <h2 style="margin:0"><?= e($calendar['label']) ?></h2>
    <div class="a-actions" style="margin:0">
      <a class="a-btn ghost small" href="<?= e(url('admin/departures/' . (int)$package['id'] . '?month=' . $prev)) ?>" aria-label="Previous month">←</a>
      <a class="a-btn ghost small" href="<?= e(url('admin/departures/' . (int)$package['id'])) ?>">This month</a>
      <a class="a-btn ghost small" href="<?= e(url('admin/departures/' . (int)$package['id'] . '?month=' . $next)) ?>" aria-label="Next month">→</a>
    </div>
  </div>

  <div class="a-cal">
    <?php foreach (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as $weekday): ?>
    <div class="a-cal-head"><?= $weekday ?></div>
    <?php endforeach ?>

    <?php foreach ($calendar['cells'] as $day): ?>
    <?php if ($day === null): ?>
    <div class="a-cal-day is-blank"></div>
    <?php else:
        $entries = $byDay[$day] ?? [];
        // The strongest state on the day wins, so a glance reads the worst news.
        $state = '';
        $titles = [];
        foreach ($entries as $entry) {
            $titles[] = (int)$entry['seats_left'] . ' of ' . (int)$entry['seats_total'] . ' places left'
                . ((int)$entry['is_open'] === 0 ? ' · closed' : '');
            $left = (int)$entry['seats_left'];
            $open = (int)$entry['is_open'] === 1;
            $next = !$open ? 'closed' : ($left < 1 ? 'sold' : ($left <= 5 ? 'low' : 'open'));
            if ($state === '' || ($next === 'closed') || ($next === 'sold' && $state !== 'closed')
                || ($next === 'low' && in_array($state, ['open', ''], true))) {
                $state = $next;
            }
        }
        $iso = sprintf('%04d-%02d-%02d', $calendar['year'], $calendar['month'], $day);
        $isToday = $iso === gmdate('Y-m-d');
        // Built whole here rather than as 'is-' . $state: a half-built class name
        // is invisible to the class checker and easy to get wrong.
        $dayClass = 'a-cal-day' . ($state === '' ? '' : ' is-' . $state) . ($isToday ? ' is-today' : '');
    ?>
    <div class="<?= e($dayClass) ?>"
         <?= $entries ? 'title="' . e(implode(' | ', $titles)) . '"' : '' ?>>
      <span class="a-cal-num"><?= $day ?></span>
      <?php foreach ($entries as $entry): ?>
      <button type="button" class="a-cal-chip <?= (int)$entry['is_open'] === 1 ? '' : 'is-off' ?>"
              data-date="<?= e($entry['depart_date']) ?>"
              title="<?= (int)$entry['seats_left'] ?> of <?= (int)$entry['seats_total'] ?> places left">
        <b><?= (int)$entry['seats_left'] ?></b>
      </button>
      <?php endforeach ?>
    </div>
    <?php endif ?>
    <?php endforeach ?>
  </div>

  <p class="a-note a-legend" style="display:flex;flex-wrap:wrap;gap:14px;margin-top:14px">
    <span><span class="a-dot is-open"></span> Places available</span>
    <span><span class="a-dot is-low"></span> Five or fewer</span>
    <span><span class="a-dot is-sold"></span> Sold out</span>
    <span><span class="a-dot is-closed"></span> Closed</span>
    <span>·</span>
    <span>Click a date below to open it.</span>
  </p>
</div>

<div class="a-card">
  <h2>Departure dates</h2>
  <table class="a-table">
    <thead><tr>
      <th>Date</th><th>Places</th><th>Group</th><th>Date price</th>
      <th>Bookings</th><th>Status</th><th></th>
    </tr></thead>
    <tbody>
      <?php foreach ($dates as $date):
          $left = (int)$date['seats_left'];
          $open = (int)$date['is_open'] === 1;
          $state = !$open ? 'closed' : ($left < 1 ? 'sold' : ($left <= 5 ? 'low' : 'open'));
      ?>
      <tr id="d-<?= (int)$date['id'] ?>">
        <td data-label="Date">
          <b><?= e(date('D j M Y', strtotime($date['depart_date']))) ?></b>
          <span class="a-dot is-<?= $state ?>" title="<?= $state ?>"></span>
        </td>
        <td data-label="Places">
          <b><?= $left ?></b> <small>of <?= (int)$date['seats_total'] ?> left</small>
          <?php if ((int)$date['seats_held'] > 0): ?>
          <br><small title="Held for an unconfirmed request"><?= (int)$date['seats_held'] ?> held</small>
          <?php endif ?>
        </td>
        <td data-label="Group"><?= (int)$date['group_size'] ?> travelling</td>
        <td data-label="Date price">
          <form method="post" class="a-inline-form">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="price">
            <input type="hidden" name="date_id" value="<?= (int)$date['id'] ?>">
            <input class="a-input" style="width:96px" type="number" name="price_override_sar" min="0"
                   value="<?= (int)($date['price_override_sar'] ?? 0) ?>"
                   title="SAR. 0 uses the package price.">
            <button class="a-btn ghost small" type="submit">Set</button>
          </form>
          <small class="a-note">SAR</small>
        </td>
        <td data-label="Bookings">
          <?php $onBoard = $passengers[(int)$date['id']] ?? []; ?>
          <?php if ($onBoard): ?>
          <details class="a-who">
            <summary><?= count($onBoard) ?> booking<?= count($onBoard) === 1 ? '' : 's' ?></summary>
            <ul>
              <?php foreach ($onBoard as $p): ?>
              <li>
                <a href="<?= e(url('admin/enquiry/' . (int)$p['id'])) ?>"><?= e($p['name']) ?></a>
                <span class="a-pill <?= e($p['status']) ?>" style="font-size:10.5px"><?= e(status_label((string)$p['status'])) ?></span>
                <small><?= e($p['phone']) ?></small>
              </li>
              <?php endforeach ?>
            </ul>
            <a class="a-btn ghost small" style="margin-top:8px"
               href="<?= e(url('admin/departure/' . (int)$package['id'] . '/' . (int)$date['id'] . '/print')) ?>"
               target="_blank" rel="noreferrer">Print this list</a>
          </details>
          <?php else: ?>
          <span class="a-note">none yet</span>
          <?php endif ?>
        </td>
        <td data-label="Status">
          <span class="a-pill <?= $state === 'closed' ? 'lost' : ($state === 'sold' ? 'new' : 'booked') ?>">
            <?= $state === 'closed' ? 'closed' : ($state === 'sold' ? 'sold out' : ($state === 'low' ? 'few left' : 'open')) ?></span>
        </td>
        <td data-label="">
          <form method="post" class="a-inline-form">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="close">
            <input type="hidden" name="date_id" value="<?= (int)$date['id'] ?>">
            <button class="a-btn ghost small" type="submit"><?= $open ? 'Close' : 'Open' ?></button>
          </form>
          <form method="post" class="a-inline-form">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="offline">
            <input type="hidden" name="date_id" value="<?= (int)$date['id'] ?>">
            <input class="a-input" style="width:64px" type="number" name="seats" value="1" min="1" aria-label="Seats sold offline">
            <button class="a-btn ghost small" type="submit" title="Seats sold by phone">Sold offline</button>
          </form>
          <form method="post" class="a-inline-form">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="delete">
            <input type="hidden" name="date_id" value="<?= (int)$date['id'] ?>">
            <button class="a-btn danger small" type="submit"
                    onclick="return confirm('Remove this departure? Bookings on it stay in Enquiries.')">Delete</button>
          </form>
        </td>
      </tr>
      <?php endforeach ?>
      <?php if (!$dates): ?>
      <tr><td colspan="7" class="a-note" data-label="">No dates yet. Add the first one below.</td></tr>
      <?php endif ?>
    </tbody>
  </table>
</div>

<div class="a-card">
  <h2>Add dates</h2>
  <form method="post">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="add">

    <div class="a-grid2">
      <div class="a-field">
        <label class="a-label" for="d-date">First date</label>
        <input class="a-input" id="d-date" type="date" name="depart_date" required min="<?= gmdate('Y-m-d') ?>">
      </div>
      <div class="a-field">
        <label class="a-label" for="d-repeat">Repeat</label>
        <select class="a-select" id="d-repeat" name="repeat">
          <option value="1">Just this date</option>
          <option value="7">Every week (4 dates)</option>
          <option value="14">Every fortnight (4 dates)</option>
          <option value="30">Every month (4 dates)</option>
        </select>
      </div>
      <div class="a-field">
        <label class="a-label" for="d-seats">Seats for sale</label>
        <input class="a-input" id="d-seats" type="number" name="seats_total" value="24" min="1">
      </div>
      <div class="a-field">
        <label class="a-label" for="d-group">Group size (travelling)</label>
        <input class="a-input" id="d-group" type="number" name="group_size" value="<?= (int)$package['group_size'] ?>" min="1">
      </div>
    </div>

    <p class="a-note">A repeated run adds four dates, each with the seat count above. Existing dates are skipped, never overwritten.</p>
    <div class="a-actions"><button class="a-btn" type="submit">Add</button></div>
  </form>
</div>

<style>
  /* The month grid. Seven equal columns, each day a cell with its departures
     shown as a chip. Small on purpose: this is a picture of a month, not a
     second copy of the table below. */
  .a-cal { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
  .a-cal-head {
    padding: 4px 6px; font-size: 10.5px; font-weight: 650; letter-spacing: .07em;
    text-transform: uppercase; color: #6b7280; text-align: center;
  }
  .a-cal-day {
    position: relative; min-height: 62px; padding: 6px;
    border: 1px solid rgba(0,0,0,.07); border-radius: 9px; background: #fff;
    display: flex; flex-direction: column; gap: 4px;
  }
  .a-cal-day.is-blank { border: 0; background: none; }
  .a-cal-day.is-open   { background: #f2fbf5; border-color: #bfe6cd; }
  .a-cal-day.is-low    { background: #fff8e6; border-color: #f2dca4; }
  .a-cal-day.is-sold   { background: #fdeeee; border-color: #f3c4c4; }
  .a-cal-day.is-closed { background: #f4f5f6; border-color: #dfe1e4; }
  .a-cal-day.is-today .a-cal-num { background: #0c6b4f; color: #fff; }
  .a-cal-num {
    display: inline-grid; place-items: center; width: 20px; height: 20px;
    border-radius: 99px; font-size: 11.5px; font-weight: 650; color: #374151;
  }
  .a-cal-chip {
    display: block; width: 100%; padding: 2px 4px; border: 0; border-radius: 5px;
    background: #0c6b4f; color: #fff; font: inherit; font-size: 11px; line-height: 1.3;
    cursor: pointer; text-align: left;
  }
  .a-cal-chip.is-off { background: #9ca3af; }
  .a-cal-chip b { font-weight: 700; }
  .a-dot {
    display: inline-block; width: 9px; height: 9px; border-radius: 99px;
    background: #d1d5db; margin-right: 5px; vertical-align: middle;
  }
  .a-dot.is-open   { background: #16a34a; }
  .a-dot.is-low    { background: #d97706; }
  .a-dot.is-sold   { background: #dc2626; }
  .a-dot.is-closed { background: #9ca3af; }

  /* Under 700px the month grid would be 7 columns of ~40px, which cannot show a
     date and a chip. It becomes a list of the days that actually have dates. */
  @media (max-width: 700px) {
    .a-legend { gap: 8px 12px; font-size: 11.5px; }
    .a-cal-head, .a-cal-day.is-blank { display: none; }
    .a-cal { grid-template-columns: 1fr; gap: 8px; }
    .a-cal-day { min-height: 0; flex-direction: row; align-items: center; gap: 10px; padding: 10px 12px; }
    .a-cal-day:not(:has(.a-cal-chip)) { display: none; }
    .a-cal-chip { width: auto; padding: 4px 10px; }
    /* A day with a date reads as "22 · 24 places" on one line. */
    .a-cal-num { background: none; color: #6b7280; width: auto; }
    .a-cal-day.is-today .a-cal-num { background: #0c6b4f; color: #fff; width: 22px; }
  }
</style>

<div class="a-actions"><a class="a-btn ghost" href="<?= e(url('admin/departures')) ?>">Every departure date</a></div>
