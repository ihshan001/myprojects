<?php
/**
 * Take a booking at the desk.
 *
 * Most offices sell Hajj and Umrah over the phone. Before this screen the only
 * way a booking existed was if the customer filled in the website form, which
 * meant the office wrote phone bookings on paper. This is that form, for staff:
 * pick the package and the date, say who is travelling, and the same pricing
 * code the website uses works out the total.
 *
 * It also confirms a website request: open a pending booking, press "Confirm
 * this booking", and the party and package arrive here already filled in. The
 * seats are not claimed twice — the request already claimed them.
 *
 * @var array  $packages
 * @var array  $tiers
 * @var array  $rooms
 * @var array  $payments
 * @var array  $dates       departure dates, each with package_id
 * @var array  $from        the enquiry being confirmed, or []
 * @var array  $errors
 * @var array  $old
 */
$from = $from ?? [];
$party = $old['party'] ?? ['adults' => 2, 'children' => 0, 'infants' => 0];
$chosenPackage = (int)($old['package_id'] ?? 0);
$chosenDate = (int)($old['package_date_id'] ?? 0);
$confirming = (int)($from['id'] ?? 0) > 0;
?>
<?php if ($errors): ?>
<div class="a-flash is-error"><?= e(implode(' ', $errors)) ?></div>
<?php endif ?>

<?php if ($confirming): ?>
<div class="a-flash">
  Confirming request <b><?= e($from['reference']) ?></b> from <?= e($from['name']) ?>.
  Its seats are already held — this turns it into a real booking without taking them twice.
</div>
<?php endif ?>

<form method="post" action="<?= e(url('admin/booking/new')) ?>">
  <?= csrf_field() ?>
  <?php if ($confirming): ?>
  <input type="hidden" name="enquiry_id" value="<?= (int)$from['id'] ?>">
  <?php endif ?>

  <div class="a-card">
    <div class="a-cardhead">
      <h2><?= $confirming ? 'Confirm this booking' : 'Booking taken at the office' ?></h2>
      <p class="a-note">The total is worked out with the same rates the website uses, at today's exchange rate.</p>
    </div>

    <div class="a-field">
      <label class="a-label" for="b-package">Package</label>
      <select class="a-select" id="b-package" name="package_id" required>
        <option value="">— choose a package —</option>
        <?php foreach ($packages as $package): ?>
        <option value="<?= (int)$package['id'] ?>" <?= $chosenPackage === (int)$package['id'] ? 'selected' : '' ?>>
          <?= e($package['name']) ?> · <?= e($package['trip_type']) ?> · <?= e(App\Support\Money::sarAsLkr((int)$package['price_sar'])) ?></option>
        <?php endforeach ?>
      </select>
    </div>

    <div class="a-field">
      <label class="a-label" for="b-date">Departure date</label>
      <select class="a-select" id="b-date" name="package_date_id" required>
        <option value="">— choose a date —</option>
        <?php foreach ($dates as $date): ?>
        <option value="<?= (int)$date['id'] ?>" data-package="<?= (int)$date['package_id'] ?>"
                <?= $chosenDate === (int)$date['id'] ? 'selected' : '' ?>>
          <?= e($date['name']) ?> — <?= e(date('D j M Y', strtotime($date['depart_date']))) ?>
          · <?= (int)$date['seats_left'] ?> places left</option>
        <?php endforeach ?>
      </select>
      <p class="a-note">Only open dates with places left are listed. A sold-out date needs seats added on the departures screen first.</p>
    </div>
  </div>

  <div class="a-card">
    <h2>Who is travelling</h2>
    <div class="a-grid2">
      <div class="a-field">
        <label class="a-label" for="b-adults">Adults</label>
        <input class="a-input" id="b-adults" name="adults" type="number" min="1" value="<?= (int)$party['adults'] ?>">
      </div>
      <div class="a-field">
        <label class="a-label" for="b-children">Children (2–11)</label>
        <input class="a-input" id="b-children" name="children" type="number" min="0" value="<?= (int)($party['children'] ?? 0) ?>">
      </div>
      <div class="a-field">
        <label class="a-label" for="b-infants">Infants under 2</label>
        <input class="a-input" id="b-infants" name="infants" type="number" min="0" value="<?= (int)($party['infants'] ?? 0) ?>">
      </div>
      <div class="a-field">
        <label class="a-label" for="b-tier">Service level</label>
        <select class="a-select" id="b-tier" name="tier">
          <?php foreach ($tiers as $tier): ?>
          <option value="<?= e($tier['name']) ?>" <?= ($old['tier'] ?? '') === $tier['name'] ? 'selected' : '' ?>>
            <?= e($tier['name']) ?><?= (int)$tier['extra_sar'] > 0 ? ' (+' . e(App\Support\Money::sar((int)$tier['extra_sar'])) . ')' : '' ?></option>
          <?php endforeach ?>
        </select>
      </div>
      <div class="a-field">
        <label class="a-label" for="b-room">Room</label>
        <select class="a-select" id="b-room" name="room">
          <?php foreach ($rooms as $room): ?>
          <option value="<?= e($room['label']) ?>" <?= ($old['room'] ?? '') === $room['label'] ? 'selected' : '' ?>><?= e($room['label']) ?></option>
          <?php endforeach ?>
        </select>
      </div>
      <div class="a-field">
        <label class="a-label" for="b-payment">How they are paying</label>
        <select class="a-select" id="b-payment" name="payment">
          <?php foreach ($payments as $payment): ?>
          <option value="<?= e($payment['label']) ?>" <?= ($old['payment'] ?? '') === $payment['label'] ? 'selected' : '' ?>><?= e($payment['label']) ?></option>
          <?php endforeach ?>
        </select>
      </div>
    </div>
  </div>

  <div class="a-card">
    <h2>The customer</h2>
    <div class="a-grid2">
      <div class="a-field">
        <label class="a-label" for="b-name">Name</label>
        <input class="a-input" id="b-name" name="name" required value="<?= e($old['name'] ?? ($from['name'] ?? '')) ?>">
      </div>
      <div class="a-field">
        <label class="a-label" for="b-phone">Phone</label>
        <input class="a-input" id="b-phone" name="phone" value="<?= e($old['phone'] ?? ($from['phone'] ?? '')) ?>">
      </div>
      <div class="a-field">
        <label class="a-label" for="b-email">Email</label>
        <input class="a-input" id="b-email" name="email" type="email" value="<?= e($old['email'] ?? ($from['email'] ?? '')) ?>">
      </div>
      <div class="a-field">
        <label class="a-label" for="b-notes">Their notes</label>
        <input class="a-input" id="b-notes" name="notes" value="<?= e($old['notes'] ?? '') ?>">
      </div>
    </div>
    <div class="a-field">
      <label class="a-label" for="b-internal">Office notes (not shown to the customer)</label>
      <textarea class="a-textarea" id="b-internal" name="admin_notes" rows="2"><?= e($old['admin_notes'] ?? '') ?></textarea>
    </div>
    <div class="a-field">
      <label class="a-label" for="b-status">This booking is</label>
      <select class="a-select" id="b-status" name="status">
        <option value="booked" <?= ($old['status'] ?? 'booked') === 'booked' ? 'selected' : '' ?>>Confirmed — paid or agreed</option>
        <option value="contacted" <?= ($old['status'] ?? '') === 'contacted' ? 'selected' : '' ?>>Spoke to them, still deciding</option>
        <option value="new" <?= ($old['status'] ?? '') === 'new' ? 'selected' : '' ?>>Pending — they will get back to us</option>
      </select>
      <p class="a-note">A booking taken at the desk is normally confirmed. Use Pending when they have not decided yet.</p>
    </div>
  </div>

  <div class="a-actions">
    <button class="a-btn" type="submit"><?= $confirming ? 'Confirm this booking' : 'Save this booking' ?></button>
    <a class="a-btn ghost" href="<?= e(url($confirming ? 'admin/enquiry/' . (int)$from['id'] : 'admin/enquiries?kind=booking')) ?>">Cancel</a>
  </div>
</form>
