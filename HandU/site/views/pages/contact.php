<?php
/**
 * Contact — the phone layout, mirroring src/pages/info.js contactPage().
 *
 * Order is deliberate: the thing most people want (a WhatsApp chat) is the
 * biggest object, the slower routes are a tidy list under it, and the office
 * hours answer the question the phone number cannot.
 *
 * Every string is a settings row except the labels and the map link.
 *
 * @var array $pageMeta
 */
$link = function (string $glyph, string $label, string $text, string $href): string {
    $external = str_starts_with($href, 'https:');
    return '<a class="contact-row surface surface-1" href="' . e($href) . '"'
        . ($external ? ' target="_blank" rel="noreferrer"' : '') . '>'
        . tile($glyph, 3, 24)
        . '<div class="contact-text"><b>' . e($label) . '</b><span>' . e($text) . '</span></div>'
        . '<span class="contact-go">' . icon('ChevronRight', 17) . '</span>'
        . '</a>';
};
?>
<div class="desk-only">
  <?= App\Support\View::render('desktop/contact', get_defined_vars()) ?>
</div>
<div class="phone-only">
<div class="screen">
  <header class="screen-head">
    <div class="title-row">
      <?= iconButton('ChevronLeft', 'Back', ['href' => url('home'), 'size' => 26]) ?>
      <h1><?= e($pageMeta['title']) ?></h1>
    </div>
    <p><?= e($pageMeta['intro']) ?></p>
  </header>

  <div class="screen-scroll inset-screen contact-panel">
    <p class="contact-lead"><?= e(setting('contact_lead', 'Speak to a real person about your journey. We answer messages in English, Sinhala and Tamil.')) ?></p>

    <a class="contact-cta-main" href="<?= e(chatUrl()) ?>" target="_blank" rel="noreferrer">
      <?= icon('WhatsApp', 26) ?>
      <div><b>Chat on WhatsApp</b><span><?= e(setting('reply_time', 'We usually reply within the hour')) ?></span></div>
      <?= icon('ArrowRight', 18) ?>
    </a>
    <p class="contact-cta-note"><?= icon('Clock', 12) ?> <?= e(setting('hours')) ?></p>

    <h2 class="contact-head">Other ways to reach us</h2>
    <div class="contact-list">
      <?= $link('Phone', 'Call the office', setting('phone'), phoneUrl()) ?>
      <?= $link('Mail', 'Email us', setting('email'), 'mailto:' . setting('email')) ?>
      <?= $link('MapPin', 'Visit us', setting('address'), setting('map_url', 'https://maps.google.com')) ?>
    </div>

    <div class="contact-hours">
      <?= icon('Clock', 15) ?>
      <div><b>Office hours</b><span><?= e(setting('hours')) ?> · Closed Fridays</span></div>
    </div>

    <?= button('Send a Message', ['variant' => 3, 'href' => url('message'), 'block' => true, 'extra' => 'mt-5']) ?>
    <p class="contact-foot"><?= e(setting('licence')) ?> · Licensed since <?= e(setting('since')) ?></p>
  </div>
</div>
</div>
