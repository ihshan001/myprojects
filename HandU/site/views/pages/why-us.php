<?php /** @var array $pageMeta @var array $benefits */ ?>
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
    <div class="benefits">
      <?php foreach ($benefits as $benefit): ?>
      <article class="benefit-card">
        <span class="medallion"><?= icon($benefit['icon'], 26) ?></span>
        <div>
          <h2><?= e($benefit['title']) ?></h2>
          <p><?= e($benefit['body']) ?></p>
        </div>
      </article>
      <?php endforeach ?>
    </div>
    <div class="contact-row" data-reveal>
      <div><h2>Still deciding?</h2>
        <p>Speak to a coordinator about your dates, group and budget. There is no obligation.</p></div>
      <?= button('Chat on WhatsApp', ['href' => chatUrl(), 'newTab' => true, 'variant' => 5, 'before' => 'WhatsApp']) ?>
    </div>
  </div>
</div>
