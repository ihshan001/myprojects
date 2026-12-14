<?php
/**
 * Every setting on the site, grouped the way the office thinks about them.
 *
 * The database key is never shown: a person editing "Phone number" does not
 * need to know it is stored as `phone`. Where a setting is not obvious, one
 * sentence underneath says what it does.
 *
 * @var array $grouped
 * @var string $area
 * @var array $areas
 * @var array $orphans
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
    'cron_key' => 'A word only you know, used by the link that retries failed messages. Your web host can call /cron-alerts?key=this-word every few minutes.',
    'hero_photo' => 'The photograph behind the headline on the home page. Choose from your photo library; upload a new one there first.',
    'splash_photo' => 'The photograph behind the opening screen, seen for a moment while the site loads.',
];
?>
<?php /* The destinations, in the same segmented control the rest of the back
         office uses. Ninety fields on one page is what made this screen feel
         like a database console; five destinations feel like a settings app. */ ?>
<div class="a-segwrap">
  <nav class="a-seg" aria-label="Which settings">
    <?php foreach ($areas as $key => $info): ?>
    <a href="<?= e(url('admin/settings/' . $key)) ?>" <?= $area === $key ? 'aria-current="page"' : '' ?>>
      <?= icon($info['icon'], 15) ?> <?= e($info['label']) ?></a>
    <?php endforeach ?>
  </nav>
</div>

<p class="a-note" style="margin:-2px 2px 14px">
  <?= e($areas[$area]['why'] ?? '') ?>
</p>

<?php if ($orphans): ?>
<div class="a-card">
  <h2>Not on this screen yet</h2>
  <p class="a-note" style="margin:0">These are stored but not placed: <?= e(implode(', ', $orphans)) ?>.</p>
</div>
<?php endif ?>

<form method="post">
  <?= csrf_field() ?>
  <?php /* Groups sit side by side on a wide screen: 62 settings one card per
           row would be a long scroll for no reason. */ ?>
  <div class="a-grid2 a-settings">
  <?php foreach ($grouped as $group => $items): ?>
  <?php $printedHeading = null;   // each card starts with its own first heading ?>
  <div class="a-card"<?= $group === 'alerts' ? ' id="alerts"' : '' ?>>
    <h2><?= e($group === 'alerts' ? 'How bookings reach you' : ucfirst($group)) ?></h2>
    <?php if ($group === 'alerts'): ?>
    <p class="a-note" style="margin:0 0 12px">A booking is saved on the site first, then a copy is sent to
      each channel below. If one fails, the booking is still there and the dashboard says what went wrong.</p>
    <?php endif ?>
    <?php if ($group === 'pricing'): ?>
    <p class="a-note" style="margin:0 0 12px">Prices are typed in riyals on each package. The site turns them
      into rupees with the rate below, so a change here updates every price on the website at once.</p>
    <?php endif ?>
    <?php foreach ($items as $item): ?>
    <?php /* A small heading whenever the subject changes, so 26 fields read as
             half a dozen short groups rather than one wall. Tracked per
             destination: `$printedHeading` starts empty because each column
             prints its own first heading. */ ?>
    <?php
      $heading = self_setting_heading($item['key']);
      $printedHeading = $printedHeading ?? null;
    ?>
    <?php if ($heading !== '' && $heading !== $printedHeading): $printedHeading = $heading; ?>
    <h3 class="a-subhead"><?= e($heading) ?></h3>
    <?php endif ?>
    <?php /* A masked field for the provider key: it is a secret, and showing it
             on screen while somebody walks past is how secrets leak. */ ?>
    <?php $secret = in_array($item['key'], ['sms_api_key'], true); ?>
    <div class="a-field">
      <label class="a-label" for="set-<?= e($item['key']) ?>"><?= e($item['label'] !== '' ? $item['label'] : $item['key']) ?></label>
      <?php if ($item['input_type'] === 'photo'): ?>
      <?php
        /**
         * A picture, chosen by looking at pictures.
         *
         * The value stored is the photo's identity, but asking somebody to type
         * `makkah-hero` would be asking them to memorise the database. This is
         * the library as a grid; the one in use is marked, and one click
         * replaces it. Uploading first is a link away, not a second form here.
         */
        $chosen = App\Support\Media::find((string)$item['value']);
        $library = App\Support\Media::all();
      ?>
      <div class="a-photopick">
        <?php if ($chosen): ?>
        <img class="a-photopick-img" src="<?= e(url($chosen['file_path'])) ?>" alt="">
        <?php else: ?>
        <div class="a-photopick-img is-empty">No photo chosen</div>
        <?php endif ?>
        <details class="a-photopick-choose">
          <summary class="a-btn ghost small"><?= icon('Image', 14) ?> Choose a different photo</summary>
          <div class="a-photogrid">
            <?php foreach ($library as $photo): ?>
            <label class="a-photogrid-item">
              <input type="radio" name="set_<?= e($item['key']) ?>"
                     value="<?= e($photo['slug']) ?>" <?= $photo['slug'] === $item['value'] ? 'checked' : '' ?>>
              <img src="<?= e(url($photo['file_path'])) ?>" alt="<?= e($photo['alt']) ?>" loading="lazy">
              <span><?= e($photo['slug']) ?></span>
            </label>
            <?php endforeach ?>
          </div>
          <p class="a-note">Not in this list? <a href="<?= e(url('admin/media')) ?>">Upload a photo</a> first,
            then come back.</p>
        </details>
      </div>
      <?php elseif ($item['input_type'] === 'textarea'): ?>
      <textarea class="a-textarea" id="set-<?= e($item['key']) ?>" name="set_<?= e($item['key']) ?>" rows="3"><?= e($item['value']) ?></textarea>
      <?php else: ?>
      <input class="a-input" id="set-<?= e($item['key']) ?>"
             type="<?= $secret ? 'password' : (in_array($item['input_type'], ['number', 'tel', 'email', 'url'], true) ? e($item['input_type']) : 'text') ?>"
             autocomplete="off"
             name="set_<?= e($item['key']) ?>" value="<?= e($item['value']) ?>">
      <?php endif ?>
      <?php if (isset($notes[$item['key']])): ?><p class="a-note"><?= e($notes[$item['key']]) ?></p><?php endif ?>
    </div>
    <?php endforeach ?>
  </div>
  <?php endforeach ?>
  </div>
  <?php /* One button, but the bar follows the scroll: with this many settings the
           owner should not have to find the bottom of the page to save. */ ?>
  <div class="a-savebar">
    <span>Changes are saved together.</span>
    <button class="a-btn" type="submit">Save settings</button>
  </div>
</form>
