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
 * @var int   $collected
 * @var array $alertCounts
 * @var array $alertFailures
 * @var array $alertTargets
 * @var array $waiting
 * @var int   $holdHours
 * @var array $demoRemaining
 */
$alertProblem = ($alertCounts['failed'] ?? 0) > 0 || (($alertCounts['queued'] ?? 0) > 0 && ($alertTargets['sms'] ?? '') === '');
?>
<?php if ($released > 0): ?>
<div class="a-flash"><?= $released ?> expired hold(s) released — those seats are back on sale.</div>
<?php endif ?>

<?php
/**
 * The day, as three questions.
 *
 * Six equally-sized numbers is a dashboard for somebody who is not doing the
 * work: they all shout and none of them says what to do next. These three say
 * "answer somebody", "fill a coach", "get paid" — and the second number in each
 * is the one that means money or risk.
 */
$pending = (int)($counts['new'] ?? 0);
$confirmed = (int)($counts['booked'] ?? 0);
$nearlyFull = 0;
foreach ($nextDepartures as $d) {
    $left = (int)($d['seats_left'] ?? 0);
    $total = (int)($d['seats_total'] ?? 0);
    if ($total > 0 && $left <= max(2, (int)round($total * 0.15))) {
        $nearlyFull++;
    }
}
?>
<?php
/**
 * A greeting and the day, before any numbers.
 *
 * Jira and Zendesk open with "here is where you are and what needs you" rather
 * than a wall of metrics. One sentence, the date, and the three things the
 * office most often starts the morning with.
 */
$hour = (int) date('G');
$dayPart = $hour < 12 ? 'Good morning' : ($hour < 17 ? 'Good afternoon' : 'Good evening');
$firstName = trim((string) explode(' ', (string) ($user['name'] ?? 'there'))[0]);
if ($firstName === '') { $firstName = 'there'; }
?>
<div class="a-greet">
  <div>
    <h2><?= e($dayPart) ?>, <?= e($firstName) ?>.<?php if ($pending > 0): ?>
      <?= (int) $pending ?> <?= $pending === 1 ? 'booking is' : 'bookings are' ?> waiting for you.<?php endif ?></h2>
    <p><?= e(date('l j F Y')) ?><?php if ($collected > 0 || $revenue > 0): ?> ·
      <?= e(App\Support\Money::format($collected)) ?> received of <?= e(App\Support\Money::format($revenue)) ?> booked<?php endif ?>.</p>
  </div>
  <div class="a-quick">
    <a class="a-btn" href="<?= e(url('admin/booking/new')) ?>"><?= icon('Plus', 16) ?> Take a booking</a>
    <a class="a-btn ghost" href="<?= e(url('admin/enquiries?status=owing')) ?>"><?= icon('Wallet', 16) ?> Still owed</a>
  </div>
</div>

<div class="a-today">
  <a class="a-tile <?= $pending > 0 ? 'needs-you' : '' ?>" href="<?= e(url('admin/enquiries?kind=booking&status=new')) ?>">
    <span class="a-tile-label">Waiting for a call back</span>
    <b class="a-tile-num"><?= $pending ?></b>
    <span class="a-tile-foot"><?= $pending > 0 ? 'Seats are held until you answer' : 'Nobody is waiting' ?></span>
  </a>
  <a class="a-tile" href="<?= e(url('admin/departures')) ?>">
    <span class="a-tile-label">Confirmed on the books</span>
    <b class="a-tile-num"><?= $confirmed ?></b>
    <span class="a-tile-foot">
      <?= e(App\Support\Money::format($collected)) ?> received
      <?php if ($revenue > $collected): ?>· <?= e(App\Support\Money::format($revenue - $collected)) ?> still to come<?php endif ?>
    </span>
  </a>
  <a class="a-tile <?= $nearlyFull > 0 ? 'nearly' : '' ?>" href="<?= e(url('admin/departures')) ?>">
    <span class="a-tile-label">Dates nearly full</span>
    <b class="a-tile-num"><?= $nearlyFull ?></b>
    <span class="a-tile-foot"><?= $departureCount ?> dates open in all</span>
  </a>
</div>

<div class="a-card">
  <div class="a-head" style="margin-bottom:12px">
    <h2 style="margin:0">Who is waiting</h2>
    <a class="a-btn ghost small" href="<?= e(url('admin/enquiries?kind=booking&status=new')) ?>">All pending</a>
  </div>
  <?php if ($waiting): ?>
  <table class="a-table">
    <thead><tr><th>Booking</th><th>Who</th><th>Package</th><th>Seats left held</th><th></th></tr></thead>
    <tbody>
      <?php foreach ($waiting as $item):
          $left = hold_hours_left((string)$item['created_at'], (int)$holdHours);
          $urgent = $left < 6;
      ?>
      <tr>
        <td data-label="Booking"><a href="<?= e(url('admin/enquiry/' . (int)$item['id'])) ?>"><?= e($item['reference']) ?></a>
          <br><small style="color:#6b7280"><?= e(date('j M, H:i', strtotime($item['created_at'] . ' UTC'))) ?></small></td>
        <td data-label="Who"><b><?= e($item['name']) ?></b><br><small style="color:#6b7280"><?= e($item['phone']) ?></small></td>
        <td data-label="Package"><?= e($item['package_name'] ?? '—') ?></td>
        <td data-label="Seats left held">
          <span class="a-pill <?= $left < 1 ? 'lost' : ($urgent ? 'new' : 'booked') ?>">
            <?= $left < 1 ? 'released' : e(hold_span((string)$item['created_at'], (int)$holdHours)) . ' left' ?></span>
        </td>
        <td data-label=""><a class="a-btn small" href="<?= e(url('admin/booking/new?from=' . (int)$item['id'])) ?>">Confirm</a></td>
      </tr>
      <?php endforeach ?>
    </tbody>
  </table>
  <p class="a-note">A website request holds its seats for <?= (int)$holdHours ?> hours. After that they go back on sale,
    so a request that lapses needs places on the date before it can be confirmed.</p>
  <?php else: ?>
  <p class="a-note">Nothing is waiting. Every website request has been answered.</p>
  <?php endif ?>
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

<?php if ($demoRemaining): ?>
<div class="a-card">
  <div class="a-head" style="margin-bottom:12px">
    <h2 style="margin:0">Before you go live</h2>
    <span class="a-pill new"><?= count($demoRemaining) ?> thing<?= count($demoRemaining) === 1 ? '' : 's' ?> to check</span>
  </div>
  <p class="a-note" style="margin-top:0">
    Everything below is still the sample content the site shipped with. None of it is broken —
    it is simply not yours yet. Each line opens the screen that changes it.
  </p>
  <ul class="a-todo">
    <?php foreach ($demoRemaining as [$what, $why, $link]): ?>
    <li>
      <a href="<?= e(url($link)) ?>"><b><?= e($what) ?></b><span><?= e($why) ?></span></a>
    </li>
    <?php endforeach ?>
  </ul>
</div>
<?php else: ?>
<div class="a-card">
  <h2>Everything here is yours</h2>
  <p class="a-note" style="margin:0">No sample content is left on the site. Every page, package,
    FAQ and policy has been edited at least once.</p>
</div>
<?php endif ?>

<div class="a-card">
  <div class="a-head" style="margin-bottom:12px">
    <h2 style="margin:0">Telling the office about bookings</h2>
    <a class="a-btn ghost small" href="<?= e(url('admin/settings#alerts')) ?>">Alert settings</a>
  </div>
  <p class="a-note" style="margin-top:0">
    A website booking arrives here as <b>pending</b>. It is saved whether or not an alert leaves,
    so nothing is ever lost — but an alert that failed is worth fixing.
  </p>
  <div class="a-alertgrid">
    <div class="a-alertbox">
      <span class="a-alertlabel">Text message (SMS)</span>
      <?php if (($alertTargets['sms'] ?? '') === ''): ?>
      <b class="a-alertbad">Not set up</b>
      <p class="a-note">Add a mobile number in Settings. Until then, bookings reach you by email only.</p>
      <?php else: ?>
      <b class="a-alertok"><?= e($alertTargets['sms']) ?></b>
      <p class="a-note"><?= (int)($alertCounts['sent'] ?? 0) ?> alert(s) sent so far.</p>
      <?php endif ?>
    </div>
    <div class="a-alertbox">
      <span class="a-alertlabel">WhatsApp</span>
      <?php if (($alertTargets['whatsapp'] ?? '') === ''): ?>
      <b class="a-alertbad">Not set up</b>
      <?php else: ?>
      <b class="a-alertok"><?= e($alertTargets['whatsapp']) ?></b>
      <?php endif ?>
    </div>
    <div class="a-alertbox">
      <span class="a-alertlabel">Email</span>
      <b class="<?= ($alertTargets['email'] ?? '') === '' ? 'a-alertbad' : 'a-alertok' ?>"><?= e($alertTargets['email'] ?: 'Not set up') ?></b>
    </div>
  </div>
  <?php if ($alertFailures): ?>
  <table class="a-table" style="margin-top:14px">
    <thead><tr><th>When</th><th>Booking</th><th>Channel</th><th>What happened</th></tr></thead>
    <tbody>
      <?php foreach ($alertFailures as $alert): ?>
      <tr>
        <td data-label="When"><?= e(date('j M, H:i', strtotime($alert['created_at'] . ' UTC'))) ?></td>
        <td data-label="Booking"><?= e($alert['reference'] ?? '—') ?></td>
        <td data-label="Channel"><?= e($alert['channel']) ?></td>
        <td data-label="What happened"><?= e($alert['error'] !== '' ? $alert['error'] : 'Waiting to be sent') ?></td>
      </tr>
      <?php endforeach ?>
    </tbody>
  </table>
  <?php endif ?>
</div>
