<?php
/**
 * 404.
 *
 * Mirrors src/layout.js notFound(): the standard screen header, then one short
 * sentence and the way back. Nothing decorative — a wrong URL should cost the
 * visitor one tap, not a page of apology.
 */
?>
<div class="screen">
  <header class="screen-head">
    <div class="title-row">
      <?= iconButton('ChevronLeft', 'Back', ['href' => url('home'), 'size' => 26]) ?>
      <h1>Page not found</h1>
    </div>
  </header>

  <div class="screen-scroll inset-screen text-center">
    <p class="mt-4 mb-7">We couldn’t find the page you were looking for.</p>
    <div class="grid gap-3">
      <?= button('Go to Home', ['href' => url('home')]) ?>
      <?= button('View Packages', ['variant' => 3, 'href' => url('packages')]) ?>
    </div>
  </div>
</div>
