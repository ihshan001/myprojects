<?php /** @var array $package @var bool $isNew @var array $errors @var array $media @var array $includes @var array $hotels @var array $dates */ ?>
<?php if ($errors): ?>
<div class="a-flash is-error"><?= e(implode(' ', $errors)) ?></div>
<?php endif ?>

<form method="post" enctype="multipart/form-data" action="<?= e(url('admin/package/' . (int)$package['id'])) ?>">
  <?= csrf_field() ?>

  <div class="a-card">
    <div class="a-cardhead">
      <h2><?= $isNew ? 'Add a package' : 'Edit this package' ?></h2>
      <p class="a-note">Fill in what you know. Everything except the name can be changed later.</p>
    </div>

    <div class="a-field">
      <label class="a-label" for="f-name">Package name</label>
      <input class="a-input" id="f-name" name="name" required value="<?= e($package['name']) ?>"
             placeholder="Umrah in December — 12 nights" data-slug-source>
      <p class="a-note">This is the name customers see on the site.</p>
    </div>

    <div class="a-grid2">
      <div class="a-field">
        <label class="a-label" for="f-type">Which journey is this?</label>
        <?php
          // Whatever the agency sells, not two words in this file. An existing
          // package whose type was removed is still selectable, so saving the
          // form cannot silently move it to a different journey.
          $journeyNames = App\Data\Journeys::names(false);
          if ($package['trip_type'] !== '' && !in_array($package['trip_type'], $journeyNames, true)) {
              $journeyNames[] = $package['trip_type'];
          }
          if (!$journeyNames) { $journeyNames = ['Umrah']; }
        ?>
        <select class="a-select" id="f-type" name="trip_type">
          <?php foreach ($journeyNames as $journeyName): ?>
          <option value="<?= e($journeyName) ?>" <?= $package['trip_type'] === $journeyName ? 'selected' : '' ?>><?= e($journeyName) ?></option>
          <?php endforeach ?>
        </select>
        <p class="a-note" style="margin:6px 0 0">
          Not here? <a href="<?= e(url('admin/journeys')) ?>">Add a journey</a>.
        </p>
      </div>
      <div class="a-field">
        <label class="a-label" for="f-price">Price per traveller (SAR)</label>
        <input class="a-input" id="f-price" name="price_sar" type="number" min="1" required value="<?= (int)$package['price_sar'] ?>">
        <p class="a-note">The site shows it in rupees: <?= e(App\Support\Money::sarAsLkr((int)$package['price_sar'])) ?> at today's rate.</p>
      </div>
      <div class="a-field">
        <label class="a-label" for="f-days">How many nights?</label>
        <input class="a-input" id="f-days" name="days" type="number" min="1" required value="<?= (int)$package['days'] ?>">
      </div>
      <div class="a-field">
        <label class="a-label" for="f-stars">Hotel stars</label>
        <input class="a-input" id="f-stars" name="stars" type="number" min="1" max="5" value="<?= (int)$package['stars'] ?>">
      </div>
      <div class="a-field">
        <label class="a-label" for="f-group">People per group</label>
        <input class="a-input" id="f-group" name="group_size" type="number" min="1" value="<?= (int)$package['group_size'] ?>">
      </div>
      <div class="a-field">
        <label class="a-label" for="f-route">Where it goes</label>
        <input class="a-input" id="f-route" name="route" value="<?= e($package['route']) ?>" placeholder="Jeddah · Makkah · Madinah">
      </div>
    </div>

    <div class="a-field">
      <label class="a-label" for="f-desc">What you'd tell a customer about it</label>
      <textarea class="a-textarea" id="f-desc" name="description" rows="4"><?= e($package['description']) ?></textarea>
    </div>
  </div>

  <div class="a-card">
    <div class="a-cardhead">
      <h2>Photo</h2>
      <p class="a-note">Any picture will do — from a phone, a camera, or a designer. We shrink it and make it load fast for you.</p>
    </div>

    <?php $cover = App\Support\Media::find((string)$package['cover_image']); ?>
    <div class="a-photo-editor" data-photo-editor>
      <figure class="a-photo-stage<?= $cover ? ' has-image' : '' ?>" data-photo-stage>
        <img data-photo-preview src="<?= $cover ? e(App\Support\Media::url($cover['slug'], true)) : '' ?>"
             alt="<?= $cover ? e($cover['alt']) : '' ?>">
        <span data-photo-placeholder>Choose a picture to preview it here.</span>
        <figcaption data-photo-caption><?= $cover ? e($cover['alt'] ?: 'Current package photo') : 'No photo selected' ?></figcaption>
      </figure>
      <div class="a-photoin-copy">
        <div class="a-field">
          <label class="a-label" for="f-photo">Add a new photo</label>
          <label class="a-btn ghost small" for="f-photo"><?= $cover ? 'Choose a new photo' : 'Choose a photo from your device' ?></label>
          <input id="f-photo" class="a-file-hidden" type="file" name="photo" accept="image/*" data-photo-upload>
          <p class="a-note" data-photo-filename>JPEG, PNG, GIF or WebP — phone photos are fine. The preview appears before you save.</p>
        </div>

        <details class="a-photo-library" <?= $cover ? '' : 'open' ?>>
          <summary>Use a photo already on the site <span><?= count($media) ?> in the library</span></summary>
          <div class="a-photo-choice-grid" role="group" aria-label="Choose a package photo">
            <label class="a-photo-option">
              <input type="radio" name="cover_image" value="" data-photo-option
                     data-preview-src="" data-preview-alt="" data-preview-label="No photo"
                     <?= !$cover ? 'checked' : '' ?>>
              <span class="a-photo-option-card">
                <span class="a-photo-none"><?= icon('Images', 22) ?></span>
                <span class="a-photo-option-label">No photo</span>
                <small>Leave this package without a picture</small>
              </span>
            </label>
            <?php foreach ($media as $photoIndex => $item):
                $photoUrl = App\Support\Media::url((string)$item['slug'], true);
                $photoLabel = trim((string)$item['alt']) !== '' ? trim((string)$item['alt']) : 'Untitled photo';
            ?>
            <label class="a-photo-option">
              <input type="radio" name="cover_image" value="<?= e($item['slug']) ?>" data-photo-option
                     data-preview-src="<?= e($photoUrl) ?>" data-preview-alt="<?= e($item['alt']) ?>"
                     data-preview-label="<?= e($photoLabel) ?>"
                     <?= $package['cover_image'] === $item['slug'] ? 'checked' : '' ?>>
              <span class="a-photo-option-card">
                <img src="<?= e($photoUrl) ?>" alt="" loading="lazy">
                <span class="a-photo-option-label"><?= e($photoLabel) ?></span>
                <small><?= e($item['category'] !== '' ? $item['category'] : 'Photo library') ?></small>
              </span>
            </label>
            <?php endforeach ?>
          </div>
          <p class="a-note">Select a thumbnail to preview it. No file names or photo codes to remember.</p>
          <p class="a-note"><a href="<?= e(url('admin/media')) ?>">Upload or manage the whole photo library</a></p>
        </details>
        <p class="a-note">The selected picture is used on the package card and its page. A new upload replaces the library choice after you save.</p>
      </div>
    </div>
  </div>

  <div class="a-card">
    <h2>Showing on the site</h2>
    <div class="a-field">
      <label class="a-label" for="f-label">Badge, if any</label>
      <input class="a-input" id="f-label" name="featured_label" value="<?= e($package['featured_label']) ?>" placeholder="Most popular">
      <p class="a-note">A short word across the photo. Leave empty for none.</p>
    </div>
    <label class="a-check"><input type="checkbox" name="is_published" value="1" <?= (int)$package['is_published'] === 1 ? 'checked' : '' ?>> Show this package on the website</label>
    <label class="a-check"><input type="checkbox" name="is_featured" value="1" <?= (int)$package['is_featured'] === 1 ? 'checked' : '' ?>> Put it on the home screen</label>
    <?php if (!$isNew): ?>
    <details class="a-more">
      <summary>More options</summary>
      <div class="a-field">
        <label class="a-label" for="f-sort">Order in the list</label>
        <input class="a-input" id="f-sort" name="sort_order" type="number" value="<?= (int)$package['sort_order'] ?>">
        <p class="a-note">Lower numbers come first.</p>
      </div>
      <?php if ($package['slug'] !== ''): ?>
      <div class="a-field">
        <label class="a-label" for="f-slug">Web address</label>
        <input class="a-input" id="f-slug" name="slug" value="<?= e($package['slug']) ?>">
        <p class="a-note">The page is at <code><?= e(url('package/' . $package['slug'])) ?></code>. Only change it if you have a reason — old links stop working.</p>
      </div>
      <?php endif ?>
    </details>
    <?php endif ?>
  </div>

  <div class="a-card a-includes-card">
    <div class="a-cardhead">
      <h2>What's included</h2>
      <p class="a-note">Choose a picture for each item and write the words customers will see. You do not need to know any icon names.</p>
    </div>
    <?php
      $includeRows = array_values($includes);
      // Four rows are ready for a new package, plus one spare on an existing
      // package. The button can add more when JavaScript is available.
      $includeSlots = max(4, count($includeRows) + 1);
    ?>
    <div class="a-include-list" data-include-list>
      <?php for ($includeIndex = 0; $includeIndex < $includeSlots; $includeIndex++):
          $includeRow = $includeRows[$includeIndex] ?? ['icon' => $includeIndex === 0 ? 'Plane' : 'Check', 'label' => ''];
      ?>
      <div class="a-include-row" data-include-row>
        <?= App\Support\View::partial('icon-picker', [
            'name' => 'include_icon[]',
            'value' => (string)$includeRow['icon'],
            'id' => 'package-include-icon-' . $includeIndex,
        ]) ?>
        <label class="a-field a-include-label">
          <span class="a-label">What is included?</span>
          <input class="a-input" name="include_label[]" value="<?= e($includeRow['label']) ?>"
                 placeholder="Flights, hotel, transport…" data-include-label>
        </label>
        <button class="a-btn danger small a-include-remove" type="button" data-remove-include>Remove</button>
      </div>
      <?php endfor ?>
    </div>
    <div class="a-actions a-include-addbar">
      <button class="a-btn ghost small" type="button" data-add-include><?= icon('Plus', 15) ?> Add another included item</button>
    </div>
    <template data-include-template>
      <div class="a-include-row" data-include-row>
        <?= App\Support\View::partial('icon-picker', [
            'name' => 'include_icon[]',
            'value' => 'Check',
            'id' => 'package-include-icon-template',
        ]) ?>
        <label class="a-field a-include-label">
          <span class="a-label">What is included?</span>
          <input class="a-input" name="include_label[]" placeholder="Flights, hotel, transport…" data-include-label>
        </label>
        <button class="a-btn danger small a-include-remove" type="button" data-remove-include>Remove</button>
      </div>
    </template>
  </div>

  <div class="a-actions">
    <button class="a-btn" type="submit"><?= $isNew ? 'Add this package' : 'Save changes' ?></button>
    <a class="a-btn ghost" href="<?= e(url('admin/packages')) ?>">Cancel</a>
    <?php if (!$isNew): ?>
    <a class="a-btn ghost" href="<?= e(url('admin/departures/' . (int)$package['id'])) ?>">Departure dates (<?= count($dates) ?>)</a>
    <?php endif ?>
  </div>
</form>
<?= App\Support\View::partial('icon-dialog') ?>
