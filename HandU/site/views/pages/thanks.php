<?php
/**
 * The confirmation screen.
 *
 * Mirrors src/pages/info.js bookingSuccess()/thankYou(): a centred celebrate
 * mark, the heading, the reference, then the two ways onward. The wrapper is
 * .screen-scroll.inset-screen so it scrolls inside the phone frame like every
 * other page.
 *
 * A website request is never a confirmed booking. The wording here says
 * PENDING in as many ways as it can without being rude, and it tells the
 * customer to keep the reference — copy it, or screenshot the page — because
 * that number is the only thing that ties their call to this request.
 *
 * @var array|null $enquiry
 */
$isBooking = $enquiry && ($enquiry['kind'] ?? '') === 'booking';
$reference = $enquiry['reference'] ?? '';
$company = setting('company_name', 'Nur Al-Haram');
$heading = $isBooking ? 'Your request is with us' : 'Thank You';
$message = $isBooking
    ? 'Thank you for choosing ' . $company . '. This is a booking request — it is not confirmed yet. '
      . 'Our office will call or email you to check availability and the final price.'
    : 'Our team will be in touch shortly. May Allah accept your journey and make it easy for you.';
?>
<div class="desk-only">
  <?= App\Support\View::render('desktop/thanks', get_defined_vars()) ?>
</div>
<div class="phone-only">
<div class="screen">
  <div class="screen-scroll inset-screen success">
    <?= iconButton('ChevronLeft', 'Back to Home', ['href' => url('home'), 'size' => 26]) ?>

    <div class="celebrate"><?= tile('Check', 3, 54) ?></div>

    <h1><?= e($heading) ?></h1>
    <p><?= e($message) ?></p>

    <?php if ($isBooking && $reference !== ''): ?>
    <div class="reference-card">
      <span class="reference-card-label">Your booking number</span>
      <strong class="reference-card-number" id="booking-number"><?= e($reference) ?></strong>
      <button class="reference-card-copy" type="button" id="copy-booking-number"
              data-copy="<?= e($reference) ?>">Copy this number</button>
      <span class="reference-card-done" id="copy-done" hidden>Copied</span>
    </div>

    <div class="reference-advice">
      <?= icon('Copy', 18) ?>
      <p><strong><?= e('Screenshot this page too.') ?></strong>
        Keep the number and the picture together — if our call does not reach you,
        quote the number and we will find your request straight away.</p>
    </div>
    <?php elseif ($reference !== ''): ?>
    <div class="reference-line">Reference <strong><?= e($reference) ?></strong></div>
    <?php endif ?>

    <?php if ($isBooking): ?>
    <p class="caption">Pending — we will get back to you. No payment has been taken.
      Your seats are held while we check availability.</p>
    <?php endif ?>

    <div class="grid gap-3 mt-8">
      <?= button('View More Packages', ['href' => url('packages')]) ?>
      <?= button('Go to Home', ['variant' => 3, 'href' => url('home')]) ?>
    </div>
  </div>
</div>
</div>
<?php if ($isBooking && $reference !== ''): ?>
<script>
/* Copy the booking number. Clipboard API where it exists, a temporary
   selection where it does not, and the number is selectable either way. */
(function () {
  var btn = document.getElementById('copy-booking-number')
  var done = document.getElementById('copy-done')
  var field = document.getElementById('booking-number')
  if (!btn || !field) return
  btn.addEventListener('click', function () {
    var text = btn.getAttribute('data-copy') || field.textContent.trim()
    function ok() {
      btn.textContent = 'Copied'
      if (done) done.hidden = false
      setTimeout(function () { btn.textContent = 'Copy this number'; if (done) done.hidden = true }, 2600)
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, fallback)
    } else { fallback() }
    function fallback() {
      var range = document.createRange()
      range.selectNodeContents(field)
      var sel = window.getSelection()
      sel.removeAllRanges()
      sel.addRange(range)
      try { document.execCommand('copy'); ok() } catch (e) { /* the text is already selected */ }
    }
  })
})();
</script>
<?php endif ?>
