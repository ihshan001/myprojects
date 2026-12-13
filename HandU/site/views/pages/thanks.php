<?php
/**
 * The confirmation screen.
 *
 * Mirrors src/pages/info.js bookingSuccess()/thankYou(): a centred celebrate
 * mark, the heading, the reference, then the two ways onward. The wrapper is
 * .screen-scroll.inset-screen so it scrolls inside the phone frame like every
 * other page.
 *
 * @var array|null $enquiry
 */
$isBooking = $enquiry && ($enquiry['kind'] ?? '') === 'booking';
$reference = $enquiry['reference'] ?? '';
$heading = $isBooking ? 'Booking Request Sent!' : 'Thank You';
$message = $isBooking
    ? 'Thank you for choosing ' . setting('company_name', 'Nur Al-Haram') . '. Our team will contact you by phone or email to confirm your booking.'
    : 'Our team will be in touch shortly. May Allah accept your journey and make it easy for you.';
?>
<div class="screen">
  <div class="screen-scroll inset-screen success">
    <?= iconButton('ChevronLeft', 'Back to Home', ['href' => url('home'), 'size' => 26]) ?>

    <div class="celebrate"><?= tile('Check', 3, 54) ?></div>

    <h1><?= e($heading) ?></h1>
    <p><?= e($message) ?></p>

    <?php if ($reference !== ''): ?>
    <div class="reference-line">Reference <strong><?= e($reference) ?></strong></div>
    <?php endif ?>

    <?php if ($isBooking): ?>
    <p class="caption">Pending confirmation. No payment has been taken. Your seats are held while we check availability.</p>
    <?php endif ?>

    <div class="grid gap-3 mt-8">
      <?= button('View More Packages', ['href' => url('packages')]) ?>
      <?= button('Go to Home', ['variant' => 3, 'href' => url('home')]) ?>
    </div>
  </div>
</div>
