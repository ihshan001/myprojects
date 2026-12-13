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
    <div class="detail-photo" data-reveal><?= photo('makkah-day', 'The Makkah Clock Tower and the Grand Mosque') ?></div>

    <section class="about-block" data-reveal>
      <p class="d-lede"><?= e(setting('company_name')) ?> helps you plan a meaningful Hajj or Umrah journey.
        Our team brings your flights, hotel stays, transfers and guided visits together in one itinerary.</p>
      <p>From your first question about visas to your last ride to the airport, you'll have a person to turn to.</p>
      <p>Whether you're visiting the holy cities for the first time or returning with family, we want you to
        have time for what brought you here.</p>
      <dl class="d-stats">
        <div><dt>142</dt><dd>Groups guided</dd></div>
        <div><dt>9,800</dt><dd>Pilgrims served</dd></div>
        <div><dt>4.9</dt><dd>Guest rating</dd></div>
        <div><dt><?= count(App\Data\Packages::all()) ?></dt><dd>Curated packages</dd></div>
      </dl>
      <?= button('Why Choose Us', ['href' => url('why-us'), 'after' => 'ArrowRight']) ?>
    </section>

    <h2 class="d-sub-title">What guides us</h2>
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
  </div>
</div>
