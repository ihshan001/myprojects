<?php
/**
 * About, why-us, FAQs, gallery and the policies, wide screens.
 *
 * These are the copy pages: a title block, then one column of prose at a
 * comfortable measure — or, for a page built out of cards, a grid. The reference
 * gives each its own module; here they share one template and pick a body by
 * name, because the differences between them are the shape of a list, not the
 * design.
 *
 * $kind is one of: about | why | faqs | gallery | policy
 *
 * @var string $kind
 * @var array  $pageMeta
 * @var array  $benefits
 * @var array  $faqs
 * @var array  $gallery
 * @var array  $categories
 */
require_once __DIR__ . '/shell.php';

$kind = $kind ?? 'about';
$activePath = ['about' => 'about', 'why' => 'why-us', 'faqs' => 'faqs', 'gallery' => 'gallery'][$kind] ?? '';
$policy = $policy ?? ['title' => '', 'intro' => '', 'items' => []];
$meta = $pageMeta ?? ['title' => '', 'intro' => ''];

/** The figures under the about prose, each a setting. */
$stats = [
    [setting('stat_groups', '142'), 'Groups guided'],
    [setting('stat_pilgrims', '9,800'), 'Pilgrims served'],
    [setting('stat_rating', '4.9'), 'Guest rating'],
    [setting('stat_packages', '7'), 'Curated packages'],
];
?>

<div class="d-page desk-page">
  <?= deskHeader(url($activePath)) ?>

  <div class="d-copy-page">
    <div class="d-page-head">
      <p class="d-eyebrow"><span></span><?= e(setting('company_name')) ?></p>
      <h1><?= e($meta['title']) ?></h1>
      <?php if (($meta['intro'] ?? '') !== ''): ?><p><?= e($meta['intro']) ?></p><?php endif ?>
    </div>

    <?php if ($kind === 'about'): ?>
    <div class="d-about">
      <div class="d-about-photo">
        <?= photo(setting('about_photo', 'makkah-day'), setting('about_photo_alt', '')) ?>
      </div>
      <div class="d-about-copy">
        <?php /* The phone page writes "At <company>, <lede>"; the wide page has
                 the company in the title already, so the sentence starts here. */ ?>
        <p class="d-lede"><?= e(ucfirst(setting('about_lede'))) ?></p>
        <p><?= e(setting('about_body_1')) ?></p>
        <p><?= e(setting('about_body_2')) ?></p>
        <dl class="d-stats">
          <?php foreach ($stats as [$value, $label]): ?>
          <div><dt><?= e($value) ?></dt><dd><?= e($label) ?></dd></div>
          <?php endforeach ?>
        </dl>
        <?= button('Why Choose Us', ['href' => url('why-us'), 'after' => 'ArrowRight']) ?>
      </div>
    </div>

    <h2 class="d-sub-title">What guides us</h2>
    <div class="d-cards">
      <?php foreach ($benefits as $benefit): ?>
      <article class="d-pkg-card" style="padding:22px">
        <span class="d-medallion"><?= icon($benefit['icon'], 21) ?></span>
        <h3 style="margin-top:14px;font:700 16px/1.4 var(--font-sans)"><?= e($benefit['title']) ?></h3>
        <p class="d-pkg-desc" style="-webkit-line-clamp:4"><?= e($benefit['body']) ?></p>
      </article>
      <?php endforeach ?>
    </div>

    <?php elseif ($kind === 'why'): ?>
    <div class="d-cards" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">
      <?php foreach ($benefits as $benefit): ?>
      <article class="d-pkg-card" style="padding:22px">
        <span class="d-medallion"><?= icon($benefit['icon'], 21) ?></span>
        <h3 style="margin-top:14px;font:700 16px/1.4 var(--font-sans)"><?= e($benefit['title']) ?></h3>
        <p class="d-pkg-desc" style="-webkit-line-clamp:4"><?= e($benefit['body']) ?></p>
      </article>
      <?php endforeach ?>
    </div>
    <div class="d-detail-actions" style="margin-top:32px">
      <?= button('See our packages', ['href' => url('packages'), 'after' => 'ArrowRight']) ?>
      <?= button('Talk to the office', ['variant' => 3, 'href' => url('contact')]) ?>
    </div>

    <?php elseif ($kind === 'faqs'): ?>
    <div class="d-faq-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 40px">
      <?= accordions($faqs, 'desk-faq-page') ?>
    </div>
    <div class="d-detail-actions" style="margin-top:32px">
      <?= button('Ask us directly', ['href' => url('contact'), 'after' => 'ArrowRight']) ?>
    </div>

    <?php elseif ($kind === 'gallery'): ?>
    <?php if ($categories): ?>
    <nav class="d-tabs" aria-label="Photo categories">
      <?php foreach ($categories as $option): ?>
      <a href="<?= e(url('gallery?category=' . rawurlencode($option))) ?>"
         <?= $option === ($category ?? '') ? 'aria-current="page"' : '' ?>><?= e($option) ?></a>
      <?php endforeach ?>
    </nav>
    <?php endif ?>
    <div class="d-gallery" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;margin-top:22px">
      <?php foreach (($items ?? []) as $item): ?>
      <figure class="d-about-photo" style="height:220px;margin:0">
        <?= photo($item['slug'], $item['alt'], true) ?>
        <figcaption class="d-detail-note" style="position:absolute;inset:auto 0 0;padding:10px 14px;background:var(--film-night-80);color:var(--on-dark)"><?= e($item['caption']) ?></figcaption>
      </figure>
      <?php endforeach ?>
    </div>

    <?php elseif ($kind === 'policy'): ?>
    <div class="d-policy">
      <?php foreach ($policy['items'] as $i => $section): ?>
      <section>
        <h2 class="d-sub-title"><?= $i + 1 ?>. <?= e($section['title']) ?></h2>
        <p><?= paragraph($section['body']) ?></p>
      </section>
      <?php endforeach ?>
      <p class="d-detail-note">Questions about these terms?
        <a href="<?= e(url('contact')) ?>">Contact our team</a>.</p>
    </div>
    <?php endif ?>
  </div>
</div>
