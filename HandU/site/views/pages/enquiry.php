<?php
/**
 * Contact and custom-trip forms. Both post to /submit with the same validation
 * the server applies to the booking form.
 *
 * @var string $kind 'contact' | 'custom'
 * @var string|null $error
 * @var array $old
 */
$custom = $kind === 'custom';
$old = $old ?? [];
$value = fn(string $key, string $fallback = '') => (string)($old[$key] ?? $fallback);
?>
<div class="screen screen-scroll">
  <header class="screen-head">
    <div class="title-row">
      <a class="icon-btn icon-btn-1" href="<?= e(url('home')) ?>" aria-label="Back"><?= icon('ArrowLeft', 21) ?></a>
      <h1><?= $custom ? 'Customize Your Trip' : 'Contact Us' ?></h1>
      <a class="icon-btn icon-btn-1" href="<?= e(url('menu')) ?>" aria-label="Menu"><?= icon('Menu', 21) ?></a>
    </div>
    <p><?= $custom
      ? 'Tell us your dates, group and preferences and we will design the journey around you.'
      : 'We are here to help you plan, book and prepare.' ?></p>
  </header>

  <div class="inset-screen">
    <?php if (!$custom): ?>
    <div class="contact-panel">
      <a class="contact-row" href="<?= e(chatUrl()) ?>" target="_blank" rel="noreferrer">
        <span class="d-medallion"><?= icon('WhatsApp', 21) ?></span>
        <b>WhatsApp</b><span><?= e(setting('phone')) ?></span></a>
      <a class="contact-row" href="<?= e(phoneUrl()) ?>">
        <span class="d-medallion"><?= icon('Phone', 21) ?></span>
        <b>Phone</b><span><?= e(setting('phone')) ?></span></a>
      <a class="contact-row" href="mailto:<?= e(setting('email')) ?>">
        <span class="d-medallion"><?= icon('Mail', 21) ?></span>
        <b>Email</b><span><?= e(setting('email')) ?></span></a>
      <div class="contact-row">
        <span class="d-medallion"><?= icon('MapPin', 21) ?></span>
        <b>Office</b><span><?= e(setting('address')) ?> · <?= e(setting('hours')) ?></span></div>
    </div>
    <?php endif ?>

    <?php if ($error): ?>
    <div class="error-box" role="alert"><?= icon('CircleAlert', 18) ?><?= e($error) ?></div>
    <?php endif ?>

    <form class="form-stack" method="post" action="<?= e(url('submit')) ?>">
      <?= csrf_field() ?>
      <input type="hidden" name="kind" value="<?= e($kind) ?>">
      <input type="hidden" name="idempotency_key" value="<?= bin2hex(random_bytes(16)) ?>">

      <?php if ($custom): ?>
      <h2 class="form-heading">Your trip</h2>
      <label class="field"><span>Pilgrimage<span class="req" aria-hidden="true"> *</span></span>
        <span class="select-wrap"><select class="control" name="trip" required>
          <option>Umrah</option><option>Hajj</option></select><?= icon('ChevronDown', 17) ?></span></label>
      <label class="field"><span>Departure month<span class="req" aria-hidden="true"> *</span></span>
        <input class="control" type="month" name="month" required min="<?= date('Y-m') ?>" value="<?= e($value('month')) ?>"></label>
      <label class="field"><span>Departure city<span class="req" aria-hidden="true"> *</span></span>
        <input class="control" name="origin" required maxlength="80" placeholder="City or nearest airport" value="<?= e($value('origin')) ?>"></label>
      <label class="field"><span>Travellers<span class="req" aria-hidden="true"> *</span></span>
        <input class="control" type="number" name="travelers" required min="1" max="100" value="<?= e($value('travelers', '2')) ?>"></label>
      <label class="field"><span>Hotel category</span>
        <span class="select-wrap"><select class="control" name="hotel">
          <option>No preference</option><option>3-star</option><option>4-star</option><option>5-star</option>
        </select><?= icon('ChevronDown', 17) ?></span></label>
      <h2 class="form-heading">Contact information</h2>
      <?php endif ?>

      <label class="field"><span>Full name<span class="req" aria-hidden="true"> *</span></span>
        <input class="control" name="name" required maxlength="80" autocomplete="name" value="<?= e($value('name')) ?>"></label>
      <label class="field"><span>Mobile number<span class="req" aria-hidden="true"> *</span></span>
        <input class="control" name="phone" required maxlength="30" inputmode="tel" autocomplete="tel" value="<?= e($value('phone')) ?>"></label>
      <label class="field"><span>Email address<span class="req" aria-hidden="true"> *</span></span>
        <input class="control" name="email" type="email" required maxlength="100" autocomplete="email" value="<?= e($value('email')) ?>"></label>
      <label class="field"><span><?= $custom ? 'Anything else?' : 'How can we help?' ?><?= $custom ? '' : '<span class="req" aria-hidden="true"> *</span>' ?></span>
        <textarea class="control" name="notes" rows="5" maxlength="1200" <?= $custom ? '' : 'required' ?>
          placeholder="<?= $custom ? 'Duration, budget or special requests' : 'How can we help?' ?>"><?= e($value('notes')) ?></textarea></label>

      <?= button($custom ? 'Request a Custom Trip' : 'Send Message', ['type' => 'submit', 'block' => true, 'after' => 'ArrowRight']) ?>
      <p class="d-note">We use these details only to respond to your request.
        Read our <a href="<?= e(url('privacy')) ?>">Privacy Policy</a>.</p>
    </form>
  </div>
</div>
