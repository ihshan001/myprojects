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
    <div class="a-photoin">
      <?php if ($cover): ?>
      <img class="a-photoin-pic" src="<?= e(App\Support\Media::url($cover['slug'], true)) ?>" alt="">
      <?php else: ?>
      <div class="a-photoin-pic is-empty">No photo yet</div>
      <?php endif ?>
      <div class="a-photoin-copy">
        <label class="a-btn ghost small" for="f-photo"><?= $cover ? 'Replace the photo' : 'Choose a photo' ?></label>
        <input id="f-photo" class="a-file-hidden" type="file" name="photo" accept="image/*"
               onchange="var f=this.files[0];if(f)document.getElementById('f-photoname').textContent=f.name">
        <p class="a-note" id="f-photoname">JPEG, PNG, GIF or WebP — phone photos are fine.</p>
        <?php if ($media): ?>
        <label class="a-label" for="f-cover" style="margin-top:10px">…or use one already on the site</label>
        <select class="a-select" id="f-cover" name="cover_image">
          <option value="">— none —</option>
          <?php foreach ($media as $item): ?>
          <option value="<?= e($item['slug']) ?>" <?= $package['cover_image'] === $item['slug'] ? 'selected' : '' ?>>
            <?= e($item['alt'] !== '' ? $item['alt'] : $item['slug']) ?><?= $item['category'] !== '' ? ' · ' . e($item['category']) : '' ?></option>
          <?php endforeach ?>
        </select>
        <?php else: ?>
        <input type="hidden" name="cover_image" value="<?= e($package['cover_image']) ?>">
        <?php endif ?>
        <p class="a-note"><a href="<?= e(url('admin/media')) ?>">See all photos</a></p>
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

  <div class="a-card">
    <h2>What's included</h2>
    <div class="a-field">
      <label class="a-label" for="f-inc">One per line, as <code>Icon|Label</code></label>
      <textarea class="a-textarea" id="f-inc" name="includes" rows="5"><?php
        foreach ($includes as $include) { echo e($include['icon'] . '|' . $include['label']) . "\n"; }
      ?></textarea>
      <p class="a-note">Icons come from the site's set: Plane, BusFront, Hotel, FileCheck2, Users, ShieldCheck, Star, Wallet.</p>
    </div>
  </div>

  <div class="a-actions">
    <button class="a-btn" type="submit"><?= $isNew ? 'Add this package' : 'Save changes' ?></button>
    <a class="a-btn ghost" href="<?= e(url('admin/packages')) ?>">Cancel</a>
    <?php if (!$isNew): ?>
    <a class="a-btn ghost" href="<?= e(url('admin/departures/' . (int)$package['id'])) ?>">Departure dates (<?= count($dates) ?>)</a>
    <?php endif ?>
  </div>
</form>
