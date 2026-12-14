<?php
$links = [
  ['Home', 'home', 'House'], ['Umrah Packages', 'packages?type=Umrah', 'Kaaba'],
  ['Hajj Packages', 'packages?type=Hajj', 'Mosque'], ['Group Departures', 'departures', 'Users'],
  ['Customize Trip', 'customize', 'ClipboardPenLine'], ['About Us', 'about', 'Info'],
  ['Gallery', 'gallery', 'Images'], ['FAQs', 'faqs', 'CircleHelp'], ['Contact Us', 'contact', 'Phone'],
];
?>
<div class="screen">
<div class="menu-screen">
  <section>
    <h1 class="sr-only">Navigation</h1>
    <div class="menu-top">
      <a class="icon-btn icon-btn-1" href="<?= e(url('home')) ?>" aria-label="Back"><?= icon('ArrowLeft', 21) ?></a>
      <?= logo('night') ?>
      <a class="icon-btn icon-btn-1" href="<?= e(url('home')) ?>" aria-label="Close navigation"><?= icon('X', 21) ?></a>
    </div>
    <div class="screen-scroll">
    <nav aria-label="Main navigation">
      <?php foreach ($links as [$label, $href, $glyph]): ?>
      <a href="<?= e(url($href)) ?>"><?= icon($glyph, 19) ?><?= e($label) ?></a>
      <?php endforeach ?>
    </nav>
    <div class="menu-legal">
      <a href="<?= e(url('terms')) ?>">Terms &amp; Conditions</a>
      <a href="<?= e(url('privacy')) ?>">Privacy Policy</a>
    </div>
    </div>
    <div class="menu-contact">
      <a href="<?= e(chatUrl()) ?>" target="_blank" rel="noreferrer">
        <?= icon('WhatsApp', 24) ?><span>Chat on WhatsApp<b><?= e(setting('phone')) ?></b></span></a>
      <a class="icon-btn icon-btn-4" href="<?= e(phoneUrl()) ?>" aria-label="Call us"><?= icon('Phone', 21) ?></a>
    </div>
  </section>
</div>
</div>
