<?php
/**
 * The booking request form.
 *
 * Mirrors src/pages/booking.js: a screen header, one scrolling stack of fields,
 * and the action in the fixed footer band. Class names come from the system —
 * .screen-form, .form-stack, .field, .control, .radio-card, .consent — so the
 * form inherits the same focus rings, hit sizes and spacing as the original.
 *
 * There is no payment step: a request is not a reservation, and the copy says so
 * twice. The live estimate is computed by assets/booking.js from the same
 * numbers Money::quote() uses server-side.
 *
 * @var array  $package
 * @var array  $dates
 * @var array  $tiers
 * @var array  $rooms
 * @var array  $payments
 * @var array  $ageGroups
 * @var array  $old
 * @var array  $errors
 * @var string $selectedDate
 * @var int    $rate
 */
$value = fn(string $key): string => (string)($old[$key] ?? '');
?>
<div class="screen">
  <header class="screen-head">
    <div class="title-row">
      <?= iconButton('ChevronLeft', 'Back', ['href' => url('package/' . $package['slug']), 'size' => 26]) ?>
      <h1>Request Seats</h1>
    </div>
    <p><?= e($package['name']) ?> · <?= e($package['trip_type']) ?></p>
  </header>

  <form class="screen-form" method="post" action="<?= e(url('book/' . $package['slug'])) ?>" novalidate>
    <input type="hidden" name="_token" value="<?= e(csrf_token()) ?>">
    <?php /* The handler needs to know this is a booking and which journey it is
             for; the slug in the action is not enough to price it. */ ?>
    <input type="hidden" name="kind" value="booking">
    <input type="hidden" name="package_id" value="<?= (int)$package['id'] ?>">

    <div class="screen-scroll inset-screen form-stack personal-info">

      <?php if (($errors ?? []) !== []): ?>
      <div class="error-box" role="alert">
        <?= icon('TriangleAlert', 18) ?>
        <span><?= e(implode(' ', array_slice($errors, 0, 3))) ?></span>
      </div>
      <?php endif ?>

      <h2 class="form-heading">Your journey</h2>

      <label class="field">
        <span>Departure date<span class="req" aria-hidden="true"> *</span></span>
        <span class="select-wrap">
          <select class="control" name="package_date_id" required>
            <?php foreach ($dates as $date):
                $seats = (int)$date['seats_left'];
                $label = shortDate($date['depart_date']) . ' — ' . $seats . ' ' . ($seats === 1 ? 'place' : 'places') . ' left';
            ?>
            <option value="<?= (int)$date['id'] ?>"
              <?= (string)($old['package_date_id'] ?? $selectedDate) === (string)$date['id'] ? 'selected' : '' ?>
              <?= $seats < 1 ? 'disabled' : '' ?>><?= e($label) ?></option>
            <?php endforeach ?>
          </select>
          <?= icon('ChevronDown', 17) ?>
        </span>
      </label>

      <fieldset class="tier-options">
        <legend class="form-heading">Package type</legend>
        <?php foreach ($tiers as $tierIndex => $tier):
            $price = App\Support\Money::sarAsLkr((int)$package['price_sar'] + (int)$tier['extra_sar']);
            // With nothing chosen yet the first tier is the default, so the
            // estimate is meaningful before the visitor touches anything.
            $chosen = ($old['tier_id'] ?? $tiers[0]['id'] ?? null);
        ?>
        <label class="radio-card">
          <input type="radio" name="tier_id" value="<?= (int)$tier['id'] ?>"
            data-extra="<?= (int)$tier['extra_sar'] ?>"
            <?= (string)$chosen === (string)$tier['id'] ? 'checked' : '' ?> required>
          <span>
            <b><?= e($tier['name']) ?></b>
            <small><?= e($tier['description'] ?? '') ?></small>
          </span>
          <strong><?= e($price) ?></strong>
        </label>
        <?php endforeach ?>
      </fieldset>

      <h2 class="form-heading">Travellers</h2>
      <div class="traveler">
        <span><b>Adults</b><small>12 years and older</small></span>
        <span class="stepper">
          <button type="button" class="icon-btn icon-btn-3" data-step="-1" data-for="adults"
                  aria-label="One fewer adult"><?= icon('Minus', 16) ?></button>
          <input class="control" type="number" name="adults" min="1" max="40" inputmode="numeric"
                 value="<?= e($value('adults') ?: '2') ?>" aria-label="Adults">
          <button type="button" class="icon-btn icon-btn-3" data-step="1" data-for="adults"
                  aria-label="One more adult"><?= icon('Plus', 16) ?></button>
        </span>
      </div>
      <div class="traveler">
        <span><b>Children</b><small>2 – 11 years, 75% of the adult rate</small></span>
        <span class="stepper">
          <button type="button" class="icon-btn icon-btn-3" data-step="-1" data-for="children"
                  aria-label="One fewer child"><?= icon('Minus', 16) ?></button>
          <input class="control" type="number" name="children" min="0" max="20" inputmode="numeric"
                 value="<?= e($value('children') ?: '0') ?>" aria-label="Children">
          <button type="button" class="icon-btn icon-btn-3" data-step="1" data-for="children"
                  aria-label="One more child"><?= icon('Plus', 16) ?></button>
        </span>
      </div>
      <div class="traveler">
        <span><b>Infants</b><small>Under 2 years, 10% of the adult rate</small></span>
        <span class="stepper">
          <button type="button" class="icon-btn icon-btn-3" data-step="-1" data-for="infants"
                  aria-label="One fewer infant"><?= icon('Minus', 16) ?></button>
          <input class="control" type="number" name="infants" min="0" max="10" inputmode="numeric"
                 value="<?= e($value('infants') ?: '0') ?>" aria-label="Infants">
          <button type="button" class="icon-btn icon-btn-3" data-step="1" data-for="infants"
                  aria-label="One more infant"><?= icon('Plus', 16) ?></button>
        </span>
      </div>

      <label class="field">
        <span>Room sharing</span>
        <span class="select-wrap">
          <select class="control" name="room">
            <?php foreach ($rooms as $room): ?>
            <option value="<?= e($room['label']) ?>" <?= $value('room') === $room['label'] ? 'selected' : '' ?>><?= e($room['label']) ?></option>
            <?php endforeach ?>
          </select>
          <?= icon('ChevronDown', 17) ?>
        </span>
      </label>

      <?php /* The estimate is one line, as in src/pages/booking.js: a label and
               the total. The per-traveller breakdown is left to the caption,
               because the row is only tall enough for one number. */ ?>
      <div class="estimate" aria-live="polite" data-estimate
           data-rate="<?= (int)$rate ?>" data-base="<?= (int)$package['price_sar'] ?>">
        <span>Estimated total</span>
        <strong data-estimate-total>—</strong>
      </div>
      <p class="caption">Rates per adult. Children pay 75%, infants 10%. One infant per adult.</p>

      <h2 class="form-heading">Your details</h2>
      <label class="field"><span>Full name<span class="req" aria-hidden="true"> *</span></span>
        <input class="control" name="name" required maxlength="80" autocomplete="name" value="<?= e($value('name')) ?>"></label>
      <label class="field"><span>Mobile number<span class="req" aria-hidden="true"> *</span></span>
        <input class="control" name="phone" required maxlength="30" inputmode="tel" autocomplete="tel" value="<?= e($value('phone')) ?>"></label>
      <label class="field"><span>Email address<span class="req" aria-hidden="true"> *</span></span>
        <input class="control" name="email" type="email" required maxlength="100" autocomplete="email" value="<?= e($value('email')) ?>"></label>

      <fieldset class="preferences">
        <legend class="form-heading">How would you like to pay?</legend>
        <?php foreach ($payments as $payment): ?>
        <label class="radio-card">
          <input type="radio" name="payment" value="<?= e($payment['label']) ?>"
            <?= $value('payment') === $payment['label'] ? 'checked' : '' ?>>
          <span><b><?= e($payment['label']) ?></b><small><?= e($payment['description'] ?? '') ?></small></span>
        </label>
        <?php endforeach ?>
      </fieldset>

      <label class="field"><span>Special requests</span>
        <textarea class="control" name="notes" rows="4" maxlength="1200"
                  placeholder="Connecting rooms, mobility support, dietary needs"><?= e($value('notes')) ?></textarea></label>

      <label class="consent">
        <input type="checkbox" name="accepted" value="1" required
          <?= $value('accepted') !== '' ? 'checked' : '' ?>>
        <span>I agree to the <a href="<?= e(url('terms')) ?>">Terms</a> and <a href="<?= e(url('privacy')) ?>">Privacy Policy</a>.</span>
      </label>

      <p class="caption">This sends a request, not a confirmed booking. It arrives as <b>pending</b> and we will get back to you to confirm availability and the final price. No payment is taken now, and you will get a booking number to keep.</p>
    </div>

    <div class="screen-actions">
      <?= button('Send Booking Request', ['type' => 'submit', 'block' => true, 'size' => 'lg', 'after' => 'ArrowRight']) ?>
    </div>
  </form>
</div>
<script src="<?= e(url('assets/booking.js')) ?>" defer></script>
