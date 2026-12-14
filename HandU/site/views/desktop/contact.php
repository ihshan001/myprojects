<?php
/**
 * Contact, wide screens.
 *
 * src/pages/info.js siteContact(): the ways to reach the office as cards on the
 * left, a message form on the right. The phone page leads with WhatsApp because
 * that is what fits a screen; a wide page can offer every route at once and
 * still put the form beside them.
 *
 * The form posts to the same /message handler the phone form uses — one
 * controller, two presentations, so an enquiry cannot behave differently
 * depending on the screen it was sent from.
 *
 * @var array $pageMeta
 */
require_once __DIR__ . '/shell.php';

$link = function (string $glyph, string $label, string $text, string $href): string {
    $external = str_starts_with($href, 'https:');
    return '<a class="d-contact-card" href="' . e($href) . '"'
        . ($external ? ' target="_blank" rel="noreferrer"' : '') . '>'
        . '<span class="d-medallion">' . icon($glyph, 21) . '</span>'
        . '<b>' . e($label) . '</b><span>' . e($text) . '</span></a>';
};
?>

<div class="d-page desk-page">
  <?= deskHeader(url('contact')) ?>

  <div class="d-copy-page">
    <div class="d-page-head">
      <h1><?= e($pageMeta['title']) ?></h1>
      <p><?= e($pageMeta['intro']) ?></p>
    </div>

    <div class="d-contact-grid">
      <div class="d-contact-list">
        <?= $link('WhatsApp', 'WhatsApp', setting('phone'), chatUrl()) ?>
        <?= $link('Phone', 'Phone', setting('phone'), phoneUrl()) ?>
        <?= $link('Mail', 'Email', setting('email'), 'mailto:' . setting('email')) ?>
        <?= $link('MapPin', 'Office', setting('address') . ' · ' . setting('hours'), setting('map_url', 'https://maps.google.com')) ?>
        <p class="d-detail-note"><?= icon('Clock', 14) ?><?= e(setting('licence')) ?> · Licensed since <?= e(setting('since')) ?></p>
      </div>

      <?php /* One handler for every form: /submit reads `kind` and decides where
               the enquiry belongs. The phone form posts here too. */ ?>
      <form class="d-contact-form" method="post" action="<?= e(url('submit')) ?>">
        <?= csrf_field() ?>
        <input type="hidden" name="kind" value="contact">
        <input type="hidden" name="idempotency_key" value="<?= bin2hex(random_bytes(16)) ?>">
        <h2>Send a message</h2>

        <label>Full name
          <input name="name" required maxlength="80" autocomplete="name"></label>
        <label>Mobile number
          <input name="phone" required maxlength="30" inputmode="tel" autocomplete="tel"></label>
        <label>Email address
          <input name="email" type="email" required maxlength="100" autocomplete="email"></label>
        <label>How can we help?
          <textarea name="notes" rows="5" maxlength="1200" required></textarea></label>

        <?= button('Send Message', ['type' => 'submit', 'block' => true]) ?>
        <p class="d-detail-note" style="margin-top:0">We use these details only to respond to your request.</p>
      </form>
    </div>
  </div>
</div>
