<?php /** @var array $pageMeta @var array $faqs */ ?>
<?php /* Wide screens get the desktop tree; the phone tree below is
         hidden once it is on. Both render from the same data. */ ?>
<div class="desk-only">
  <?= App\Support\View::render('desktop/copy', get_defined_vars() + ['kind' => 'faqs']) ?>
</div>
<div class="phone-only">
<div class="screen screen-scroll">
  <header class="screen-head">
    <div class="title-row">
      <a class="icon-btn icon-btn-1" href="<?= e(url('home')) ?>" aria-label="Back"><?= icon('ArrowLeft', 21) ?></a>
      <h1><?= e($pageMeta['title']) ?></h1>
      <a class="icon-btn icon-btn-1" href="<?= e(url('menu')) ?>" aria-label="Menu"><?= icon('Menu', 21) ?></a>
    </div>
    <p><?= e($pageMeta['intro']) ?></p>
  </header>
  <div class="inset-screen">
    <?= accordions($faqs, 'page-faqs', true) ?>
    <div class="faq-cta" data-reveal>
      <div>
        <h2><?= e(setting('faq_cta_title', 'Still have a question?')) ?></h2>
        <p><?= e(setting('faq_cta_body', 'Our team replies on WhatsApp, usually within the hour.')) ?></p>
      </div>
      <?= button('Contact Us', ['href' => url('contact'), 'after' => 'ArrowRight']) ?>
    </div>
  </div>
</div>
</div>
