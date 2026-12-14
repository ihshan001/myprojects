<?php
/**
 * The receipt, wide screens.
 *
 * The same promise as the phone screen — pending, we will get back to you —
 * laid out as a document: one centred column, the number on a card the width of
 * the page, the screenshot advice beside it. The reference app draws this as
 * "booking sent"; the wording is ours.
 *
 * @var array|null $enquiry
 */
require_once __DIR__ . '/shell.php';

$isBooking = $enquiry && ($enquiry['kind'] ?? '') === 'booking';
$reference = (string)($enquiry['reference'] ?? '');
$company = setting('company_name', 'Nur Al-Haram');
$name = trim((string)($enquiry['name'] ?? ''));
$packageName = (string)($enquiry['package_name'] ?? '');
?>

<div class="d-page desk-page">
  <?= deskHeader() ?>

  <div class="d-receipt">
    <div class="d-receipt-mark"><?= tile('Check', 3, 40) ?></div>
    <p class="d-eyebrow"><span></span><?= $isBooking ? 'Booking request' : 'Message received' ?></p>
    <h1><?= $isBooking ? 'Your request is with us' : 'Thank you' ?></h1>
    <p class="d-receipt-lede">
      <?php if ($isBooking): ?>
        Thank you<?= $name !== '' ? ', ' . e($name) : '' ?><?= $packageName !== '' ? ' — we have your request for ' . e($packageName) : '' ?>.
        <strong>This is not confirmed yet.</strong> Our office will call or email you to check
        availability and the final price. No payment has been taken.
      <?php else: ?>
        Our team will be in touch shortly. May Allah accept your journey and make it easy for you.
      <?php endif ?>
    </p>

    <?php if ($reference !== ''): ?>
    <div class="d-receipt-ref">
      <div class="d-receipt-ref-body">
        <span class="d-receipt-ref-label">Your booking number</span>
        <strong id="booking-number"><?= e($reference) ?></strong>
        <button type="button" class="d-receipt-copy" id="copy-booking-number" data-copy="<?= e($reference) ?>">Copy this number</button>
        <span class="d-receipt-done" id="copy-done" hidden>Copied</span>
      </div>
      <div class="d-receipt-advice">
        <?= icon('Copy', 20) ?>
        <p><strong>Screenshot this page as well.</strong> Keep the number and the picture
          together — if our call does not reach you, quote the number and we will find your
          request straight away.</p>
      </div>
    </div>
    <?php endif ?>

    <div class="d-receipt-actions">
      <?= button('Browse packages', ['href' => url('packages')]) ?>
      <?= button('Back to home', ['variant' => 3, 'href' => url('home')]) ?>
    </div>

    <p class="d-receipt-foot">
      <?= e($company) ?> · <?= e(setting('phone')) ?> · <?= e(setting('email')) ?>
    </p>
  </div>
</div>

<?php if ($reference !== ''): ?>
<script>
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
      sel.removeAllRanges(); sel.addRange(range)
      try { document.execCommand('copy'); ok() } catch (e) {}
    }
  })
})();
</script>
<?php endif ?>
