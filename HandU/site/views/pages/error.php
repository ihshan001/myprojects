<?php
/**
 * The failure screen, used for a bad request, a rate limit, or a 500.
 *
 * Same shell as the confirmation screen so a visitor who hits an error is still
 * inside the site they were reading, not on a bare page.
 *
 * @var string $heading
 * @var string $message
 */
?>
<div class="screen">
  <div class="screen-scroll inset-screen success">
    <div class="celebrate"><?= tile('CircleAlert', 2, 54) ?></div>
    <h1><?= e($heading ?? 'Something went wrong') ?></h1>
    <p><?= e($message ?? 'Please try again, or call the office.') ?></p>
    <div class="grid gap-3 mt-8">
      <?= button('Back to Home', ['href' => url('home')]) ?>
      <?= button('Contact Us', ['variant' => 3, 'href' => url('contact')]) ?>
    </div>
  </div>
</div>
