<?php /** @var array $enquiry @var array $party @var array|null $date */ ?>
<div class="a-card">
  <div class="a-head" style="margin-bottom:12px">
    <h2 style="margin:0"><?= e($enquiry['reference']) ?> ·
      <span class="a-pill <?= e($enquiry['status']) ?>"><?= e(status_label((string)$enquiry['status'])) ?></span></h2>
    <?php if (($enquiry['status'] ?? '') === 'booked'): ?>
    <a class="a-btn small" target="_blank" rel="noreferrer"
       href="<?= e(url('admin/confirmation/' . (int)$enquiry['id'])) ?>">
      <?= icon('ClipboardList', 15) ?> Confirmation letter</a>
    <?php endif ?>
  </div>
  <table class="a-table a-facts">
    <tbody>
      <tr><th style="width:180px">Name</th><td><?= e($enquiry['name']) ?></td></tr>
      <tr><th>Phone</th><td>
        <div class="a-contacts">
          <?php /* tel: wants an international number without spaces, or a phone
                   dials nothing. The display keeps the number as typed. */ ?>
          <a class="a-call" href="tel:+<?= e(phone_e164($enquiry['phone'])) ?>"><?= icon('PhoneCall', 16) ?> <?= e($enquiry['phone']) ?></a>
          <a class="a-btn ghost small" target="_blank" rel="noreferrer"
             href="https://wa.me/<?= e(phone_e164($enquiry['phone'])) ?>"><?= icon('WhatsApp', 15) ?> WhatsApp</a>
        </div></td></tr>
      <tr><th>Email</th><td><a href="mailto:<?= e($enquiry['email']) ?>"><?= e($enquiry['email']) ?></a></td></tr>
      <tr><th>What it is</th><td><?= e(['booking' => 'Booking request', 'contact' => 'Message', 'custom' => 'Custom trip'][$enquiry['kind']] ?? $enquiry['kind']) ?></td></tr>
      <?php if ($enquiry['package_name']): ?>
      <tr><th>Package</th><td><?= e($enquiry['package_name']) ?></td></tr>
      <tr><th>Departure</th><td><?= e($enquiry['depart_date'] ? date('D j M Y', strtotime($enquiry['depart_date'])) : '—') ?>
        <?php if ($date): ?><br><small style="color:#6b7280"><?= (int)$date['seats_left'] ?> seats left, <?= (int)$date['seats_held'] ?> held</small><?php endif ?></td></tr>
      <?php endif ?>
      <?php if ($party): ?>
      <tr><th>Travellers</th><td><?= e(party_words($party)) ?></td></tr>
      <?php endif ?>
      <?php if ($enquiry['tier']): ?>
      <tr><th>Service</th><td><?= e($enquiry['tier']) ?> · <?= e($enquiry['room']) ?> · <?= e($enquiry['payment']) ?></td></tr>
      <?php endif ?>
      <?php if ($enquiry['total_lkr']): ?>
      <tr><th>Total</th><td><b><?= e(App\Support\Money::format((int)$enquiry['total_lkr'])) ?></b>
        <small style="color:#6b7280"> at <?= e((string)(float)$enquiry['rate_used']) ?> LKR/SAR on the day of the request</small></td></tr>
      <?php endif ?>
      <?php
        // Extras were stored as JSON while the form was being built. Anyone
        // reading this screen wants sentences, so pair each stored key with the
        // label the form shows for it, and drop anything unreadable.
        $extras = json_decode((string)$enquiry['extras_json'], true);
        $extras = is_array($extras) ? array_filter($extras, fn($v) => $v !== '' && $v !== null && $v !== []) : [];
        $extraLabels = ['airport' => 'Airport pickup', 'wheelchair' => 'Wheelchair help',
            'visa' => 'Visa help', 'vip' => 'VIP tent', 'notes' => 'Extra detail'];
      ?>
      <?php if ($extras): ?>
      <tr><th>Trip details</th><td>
        <?php foreach ($extras as $key => $value): ?>
        <?= e($extraLabels[$key] ?? ucfirst(str_replace('_', ' ', (string)$key))) ?>:
        <b><?= e(is_array($value) ? implode(', ', $value) : (string)$value) ?></b><br>
        <?php endforeach ?>
      </td></tr>
      <?php endif ?>
      <tr><th>Their message</th><td><?= $enquiry['notes'] !== '' ? paragraph($enquiry['notes']) : '—' ?></td></tr>
      <tr><th>Received</th><td><?= e(date('D j M Y, H:i', strtotime($enquiry['created_at'] . ' UTC'))) ?> UTC</td></tr>
      <?php if (($enquiry['status'] ?? '') === 'new' && !empty($enquiry['package_date_id'])): ?>
      <?php $hold = App\Support\Settings::int('hold_hours', 24); $left = hold_hours_left((string)$enquiry['created_at'], $hold); ?>
      <tr><th>Seats held</th><td>
        <?php if ($left < 1): ?>
        <b style="color:#b45309">Lapsed — the seats are back on sale. Confirm now and the date needs places first.</b>
        <?php elseif ($left < 6): ?>
        <b style="color:#b45309">Ends in <?= e(hold_span((string)$enquiry['created_at'], $hold)) ?> — call them soon or the seats go back on sale.</b>
        <?php else: ?>
        Ends in <?= e(hold_span((string)$enquiry['created_at'], $hold)) ?> (a <?= $hold ?>-hour hold).
        <?php endif ?>
      </td></tr>
      <?php endif ?>
    </tbody>
  </table>
</div>

<?php if (($enquiry['kind'] ?? '') === 'booking' && $enquiry['status'] !== 'booked'): ?>
<div class="a-card">
  <h2>This request is pending</h2>
  <p class="a-note" style="margin-top:0">
    The customer was told we would get back to them. When you have spoken to them and the
    journey is agreed, confirm it here — the party and the date carry over.
  </p>
  <div class="a-actions">
    <a class="a-btn" href="<?= e(url('admin/booking/new?from=' . (int)$enquiry['id'])) ?>">Confirm this booking</a>
    <form method="post" class="a-inline"><?= csrf_field() ?>
      <input type="hidden" name="action" value="status">
      <input type="hidden" name="status" value="contacted">
      <button class="a-btn ghost" type="submit">Mark as replied</button>
    </form>
  </div>
</div>
<?php endif ?>

<?php if (($enquiry['kind'] ?? '') === 'booking' && $enquiry['status'] === 'booked'): ?>
<div class="a-card">
  <h2>This booking is confirmed</h2>
  <p class="a-note" style="margin-top:0">
    Its seats are sold and will not go back on sale. If the customer drops out, release the
    seats below so somebody else can book the date.
  </p>
  <form method="post" class="a-actions"><?= csrf_field() ?>
    <input type="hidden" name="action" value="status">
    <input type="hidden" name="status" value="lost">
    <button class="a-btn ghost" type="submit">They cancelled — mark as not going</button>
  </form>
</div>
<?php else: ?>
<?php /* One place to decide what happened to a request, in the office's words.
         The old screen had a status dropdown saying "Booked" while every other
         screen said "Confirmed", plus a second card doing the same job. */ ?>
<div class="a-card">
  <h2>What happened to this <?= ($enquiry['kind'] ?? '') === 'booking' ? 'request' : 'message' ?>?</h2>
  <form method="post" class="a-actions"><?= csrf_field() ?>
    <input type="hidden" name="action" value="status">
    <?php foreach (['contacted' => 'We spoke to them', 'lost' => 'Not going ahead'] as $key => $label): ?>
    <button class="a-btn ghost" name="status" value="<?= $key ?>" type="submit"><?= e($label) ?></button>
    <?php endforeach ?>
    <?php if (($enquiry['kind'] ?? '') !== 'booking'): ?>
    <button class="a-btn ghost" name="status" value="expired" type="submit">Nothing needed</button>
    <?php endif ?>
  </form>
  <p class="a-note">
    To confirm a booking, use <b>Confirm this booking</b> above — that is what claims the seats.
  </p>
</div>
<?php endif ?>

<?php
/**
 * What the customer submitted is theirs.
 *
 * Everything arrives locked. The office changes how a booking is *handled* in
 * the open — status, notes, seats — but changing the name, phone or email the
 * customer typed is a deliberate act: it needs a reason, it is recorded, and
 * it lasts only as long as the change itself. The padlock below says which
 * state the record is in, in words rather than a toggle.
 */
?>
<div class="a-card a-lock <?= $locked ? 'is-locked' : 'is-open' ?>">
  <div class="a-lockrow">
    <span class="a-lockicon"><?= icon($locked ? 'ShieldCheck' : 'CircleAlert', 20) ?></span>
    <div>
      <b><?= $locked ? 'Locked — this is what the customer submitted' : 'Unlocked for editing' ?></b>
      <p class="a-note" style="margin:2px 0 0">
        <?php if ($locked): ?>
        Nobody can change their name, number or email by accident. The status, notes and seats
        below are always yours to change.
        <?php else: ?>
        Their details can be changed for now. Tell the log why when you are done, and it locks
        itself again.
        <?php endif ?>
      </p>
    </div>
  </div>

  <?php if (!empty($enquiry['unlocked_reason'])): ?>
  <p class="a-note" style="margin:10px 0 0">
    Last unlocked <?= e(date('j M Y', strtotime($enquiry['unlocked_at'] . ' UTC'))) ?>
    — “<?= e($enquiry['unlocked_reason']) ?>”
  </p>
  <?php endif ?>

  <?php if ($locked): ?>
  <details class="a-more" style="margin-top:12px">
    <summary>Unlock to correct something</summary>
    <form method="post" style="margin-top:12px">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="unlock">
      <div class="a-field">
        <label class="a-label" for="unlock-why">What needs correcting?</label>
        <input class="a-input" id="unlock-why" name="reason" required minlength="4"
               placeholder="She rang to say her surname is spelt Farook, not Farok">
        <p class="a-note">Kept in the record. “Correcting a spelling” is enough — it just has to be true.</p>
      </div>
      <div class="a-actions"><button class="a-btn" type="submit">Unlock this booking</button></div>
    </form>
  </details>
  <?php else: ?>
  <form method="post" style="margin-top:14px">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="details">
    <div class="a-grid2">
      <div class="a-field"><label class="a-label" for="e-name">Their name</label>
        <input class="a-input" id="e-name" name="name" value="<?= e($enquiry['name']) ?>" required></div>
      <div class="a-field"><label class="a-label" for="e-phone">Phone number</label>
        <input class="a-input" id="e-phone" name="phone" type="tel" value="<?= e($enquiry['phone']) ?>"></div>
    </div>
    <div class="a-field"><label class="a-label" for="e-email">Email</label>
      <input class="a-input" id="e-email" name="email" type="email" value="<?= e($enquiry['email']) ?>"></div>
    <div class="a-actions">
      <button class="a-btn" type="submit">Save and lock again</button>
      <button class="a-btn ghost" type="submit" name="action" value="lock">Keep it unlocked</button>
    </div>
  </form>
  <?php endif ?>
</div>

<div class="a-card">
  <h2>Internal notes</h2>
  <form method="post">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="notes">
    <textarea class="a-textarea" name="admin_notes" rows="4"><?= e($enquiry['admin_notes']) ?></textarea>
    <div class="a-actions"><button class="a-btn" type="submit">Save notes</button></div>
  </form>
</div>

<div class="a-actions">
  <form method="post"><?= csrf_field() ?>
    <input type="hidden" name="action" value="release">
    <button class="a-btn ghost" type="submit" onclick="return confirm('Return the held seats to sale?')">Release seats</button></form>
  <form method="post"><?= csrf_field() ?>
    <input type="hidden" name="action" value="delete">
    <button class="a-btn danger" type="submit" onclick="return confirm('Delete this enquiry permanently?')">Delete</button></form>
  <?php /* No back link here: the header already carries one, named after where
           it goes. Two of them in different places is the sort of thing that
           makes a tool feel bigger than it is. */ ?>
</div>
