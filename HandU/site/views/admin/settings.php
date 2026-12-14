<?php
/**
 * Every setting on the site, grouped the way the office thinks about them.
 *
 * The database key is never shown: a person editing "Phone number" does not
 * need to know it is stored as `phone`. Where a setting is not obvious, one
 * sentence underneath says what it does.
 *
 * @var array $grouped
 */
$notes = [
    'notify_sms_to' => 'A new booking is texted to this number within seconds. Leave empty to turn text alerts off.',
    'notify_whatsapp_to' => 'The WhatsApp number that should receive new bookings, digits only, starting with 94.',
    'notify_email' => 'Where booking emails go. This always works, even before text alerts are set up.',
    'sms_gateway' => 'Your text-message provider: dialog, twilio, or none.',
    'sms_api_key' => 'The key from your provider. Never shown on the website.',
    'sms_sender' => 'The name a text message appears to come from. Some providers only allow approved names.',
    'rate_lkr' => 'Prices are entered in Saudi riyals. The site shows rupees using this rate.',
    'hold_hours' => 'How long an unanswered request keeps its seats before they go back on sale.',
    'lead_days' => 'How many days ahead a customer may book.',
    'cron_key' => 'A word only you know. Point a cron job at /cron-alerts.php?key=this-word so a failed text message is retried automatically.',
];
?>
<form method="post">
  <?= csrf_field() ?>
  <?php /* Groups sit side by side on a wide screen: 62 settings one card per
           row would be a long scroll for no reason. */ ?>
  <div class="a-grid2 a-settings">
  <?php foreach ($grouped as $group => $items): ?>
  <div class="a-card">
    <h2><?= e($group === 'alerts' ? 'How bookings reach you' : ucfirst($group)) ?></h2>
    <?php if ($group === 'alerts'): ?>
    <p class="a-note" style="margin:0 0 12px">A booking is saved on the site first, then a copy is sent to
      each channel below. If one fails, the booking is still there and the dashboard says what went wrong.</p>
    <?php endif ?>
    <?php foreach ($items as $item): ?>
    <div class="a-field">
      <label class="a-label" for="set-<?= e($item['key']) ?>"><?= e($item['label'] !== '' ? $item['label'] : $item['key']) ?></label>
      <?php if ($item['input_type'] === 'textarea'): ?>
      <textarea class="a-textarea" id="set-<?= e($item['key']) ?>" name="set_<?= e($item['key']) ?>" rows="3"><?= e($item['value']) ?></textarea>
      <?php else: ?>
      <input class="a-input" id="set-<?= e($item['key']) ?>"
             type="<?= in_array($item['input_type'], ['number', 'tel', 'email', 'url'], true) ? e($item['input_type']) : 'text' ?>"
             name="set_<?= e($item['key']) ?>" value="<?= e($item['value']) ?>">
      <?php endif ?>
      <?php if (isset($notes[$item['key']])): ?><p class="a-note"><?= e($notes[$item['key']]) ?></p><?php endif ?>
    </div>
    <?php endforeach ?>
  </div>
  <?php endforeach ?>
  </div>
  <div class="a-actions"><button class="a-btn" type="submit">Save all settings</button></div>
</form>
