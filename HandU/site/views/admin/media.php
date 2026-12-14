<?php /** @var array $media @var array $categories @var string $uploadMax */ ?>
<div class="a-card">
  <h2>Upload a photo</h2>
  <form method="post" enctype="multipart/form-data" class="a-grid2">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="upload">
    <div class="a-field"><label class="a-label" for="m-file">Photo</label>
      <input class="a-input" id="m-file" type="file" name="photo" accept="image/*" required>
      <p class="a-note">Any picture — JPEG, PNG, GIF or WebP, straight from a phone is fine. It is shrunk and saved as WebP automatically. Limit: <?= e($uploadMax) ?>.</p></div>
    <div class="a-field"><label class="a-label" for="m-alt">What is in the photo?</label>
      <input class="a-input" id="m-alt" name="alt" placeholder="The Haram at night">
      <p class="a-note">A few words. Helps people who cannot see the picture.</p></div>
    <div class="a-field"><label class="a-label" for="m-cat">Category</label>
      <select class="a-select" id="m-cat" name="category">
        <?php foreach (array_unique(array_merge($categories, ['Makkah', 'Madinah', 'Our Groups'])) as $category): ?>
        <option value="<?= e($category) ?>"><?= e($category) ?></option>
        <?php endforeach ?>
      </select></div>
    <div class="a-field"><label class="a-label" for="m-caption">Caption</label>
      <input class="a-input" id="m-caption" name="caption"></div>
    <div class="a-field" style="display:flex;align-items:flex-end">
      <button class="a-btn" type="submit">Upload</button></div>
  </form>
</div>

<div class="a-card">
  <h2>Library (<?= count($media) ?>)</h2>
  <div class="a-media-grid">
    <?php foreach ($media as $item): ?>
    <div class="a-media">
      <img src="<?= e(App\Support\Media::url($item['slug'], true)) ?>" alt="<?= e($item['alt']) ?>" loading="lazy">
      <div>
        <b class="a-media-name"><?= e($item['alt'] !== '' ? $item['alt'] : $item['slug']) ?></b>
        <span class="a-note" style="display:block;margin:1px 0 0"><?= e(App\Support\Photo::human((int)$item['bytes'])) ?><?= str_ends_with($item['file_path'], '.webp') ? ' · WebP' : '' ?></span>
        <form method="post" style="margin-top:6px">
          <?= csrf_field() ?>
          <input type="hidden" name="action" value="save">
          <input type="hidden" name="id" value="<?= (int)$item['id'] ?>">
          <input class="a-input" name="alt" value="<?= e($item['alt']) ?>" placeholder="What is in the photo?" style="font-size:12px;padding:5px 7px">
          <input class="a-input" name="caption" value="<?= e($item['caption']) ?>" placeholder="Caption" style="font-size:12px;padding:5px 7px;margin-top:4px">
          <input class="a-input" name="category" value="<?= e($item['category']) ?>" placeholder="Category" style="font-size:12px;padding:5px 7px;margin-top:4px">
          <input class="a-input" name="thumb_path" value="<?= e($item['thumb_path']) ?>" placeholder="Thumb path" style="font-size:12px;padding:5px 7px;margin-top:4px">
          <button class="a-btn small" type="submit" style="margin-top:6px;width:100%;justify-content:center">Save</button>
        </form>
        <?php if (str_starts_with($item['file_path'], 'uploads/')): ?>
        <form method="post" style="margin-top:4px"><?= csrf_field() ?>
          <input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?= (int)$item['id'] ?>">
          <button class="a-btn danger small" type="submit" style="width:100%;justify-content:center"
                  onclick="return confirm('Delete this photo?')">Delete</button></form>
        <?php endif ?>
      </div>
    </div>
    <?php endforeach ?>
  </div>
</div>
