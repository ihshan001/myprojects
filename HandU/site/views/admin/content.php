<?php
/** @var string $section @var array $pages @var array $faqs @var array $benefits @var array $reviews @var array $policySections */
$tabs = [
  'pages' => 'Pages', 'faqs' => 'FAQs', 'benefits' => 'Benefits',
  'reviews' => 'Reviews', 'policies' => 'Policies',
];
$active = $section !== '' && isset($tabs[$section]) ? $section : 'pages';
?>
<div class="a-card">
  <div class="a-actions" style="margin:0 0 16px">
    <?php foreach ($tabs as $key => $label): ?>
    <a class="a-btn <?= $active === $key ? '' : 'ghost' ?> small"
       href="<?= e(url('admin/content/' . $key)) ?>"><?= $label ?></a>
    <?php endforeach ?>
  </div>

  <?php if ($active === 'pages'): ?>
  <p class="a-note" style="margin-bottom:14px">
    These are the headings and search-engine text for each page. The home screen's
    hero wording lives in <a href="<?= e(url('admin/settings')) ?>">Settings → Home</a>.
  </p>
  <?php foreach ($pages as $page): ?>
  <details class="a-row" <?= $page['slug'] === 'home' ? 'open' : '' ?>>
    <summary><span><?= e($page['title']) ?></span>
      <code>/<?= e($page['slug']) ?></code></summary>
    <form method="post" style="margin-top:14px">
      <?= csrf_field() ?>
      <input type="hidden" name="section" value="pages">
      <input type="hidden" name="row_action" value="save">
      <input type="hidden" name="id" value="<?= (int)$page['id'] ?>">
      <div class="a-field"><label class="a-label">Heading</label>
        <input class="a-input" name="title" value="<?= e($page['title']) ?>"></div>
      <div class="a-field"><label class="a-label">Intro line (under the heading)</label>
        <textarea class="a-textarea" name="intro" rows="2"><?= e($page['intro']) ?></textarea></div>
      <div class="a-grid2">
        <div class="a-field"><label class="a-label">Browser title (SEO)</label>
          <input class="a-input" name="meta_title" value="<?= e($page['meta_title']) ?>"></div>
        <div class="a-field"><label class="a-label">Meta description (SEO)</label>
          <input class="a-input" name="meta_description" value="<?= e($page['meta_description']) ?>"></div>
      </div>
      <label class="a-label"><input type="checkbox" name="is_published" value="1" <?= (int)$page['is_published'] === 1 ? 'checked' : '' ?>> Published</label>
      <div class="a-actions"><button class="a-btn" type="submit">Save page</button></div>
    </form>
  </details>
  <?php endforeach ?>

  <?php elseif ($active === 'faqs'): ?>
  <?php foreach ($faqs as $faq): ?>
  <details class="a-card" style="margin:0 0 12px">
    <summary style="cursor:pointer"><?= e($faq['question']) ?>
      <?= (int)$faq['show_on_home'] === 1 ? ' <span class="a-pill new">home</span>' : '' ?>
      <?= (int)$faq['is_published'] === 0 ? ' <span class="a-pill lost">hidden</span>' : '' ?></summary>
    <form method="post" style="margin-top:14px">
      <?= csrf_field() ?>
      <input type="hidden" name="section" value="faqs">
      <input type="hidden" name="row_action" value="save">
      <input type="hidden" name="id" value="<?= (int)$faq['id'] ?>">
      <div class="a-field"><label class="a-label">Question</label>
        <input class="a-input" name="question" value="<?= e($faq['question']) ?>"></div>
      <div class="a-field"><label class="a-label">Answer</label>
        <textarea class="a-textarea" name="answer" rows="4"><?= e($faq['answer']) ?></textarea></div>
      <div class="a-grid2">
        <label class="a-label"><input type="checkbox" name="show_on_home" value="1" <?= (int)$faq['show_on_home'] === 1 ? 'checked' : '' ?>> Show on the home screen</label>
        <label class="a-label"><input type="checkbox" name="is_published" value="1" <?= (int)$faq['is_published'] === 1 ? 'checked' : '' ?>> Published</label>
        <div class="a-field"><label class="a-label">Order</label>
          <input class="a-input" type="number" name="sort_order" value="<?= (int)$faq['sort_order'] ?>"></div>
      </div>
      <div class="a-actions"><button class="a-btn" type="submit">Save</button></div>
    </form>
    <form method="post"><?= csrf_field() ?>
      <input type="hidden" name="section" value="faqs">
      <input type="hidden" name="row_action" value="delete">
      <input type="hidden" name="id" value="<?= (int)$faq['id'] ?>">
      <button class="a-btn danger small" type="submit" onclick="return confirm('Delete this FAQ?')">Delete</button></form>
  </details>
  <?php endforeach ?>
  <div class="a-card">
    <h2>Add an FAQ</h2>
    <form method="post">
      <?= csrf_field() ?>
      <input type="hidden" name="section" value="faqs">
      <input type="hidden" name="row_action" value="create">
      <div class="a-field"><label class="a-label">Question</label><input class="a-input" name="question" required></div>
      <div class="a-field"><label class="a-label">Answer</label><textarea class="a-textarea" name="answer" rows="3" required></textarea></div>
      <div class="a-actions"><button class="a-btn" type="submit">Add FAQ</button></div>
    </form>
  </div>

  <?php elseif ($active === 'benefits'): ?>
  <?php foreach ($benefits as $benefit): ?>
  <form method="post" class="a-card" style="margin:0 0 12px">
    <?= csrf_field() ?>
    <input type="hidden" name="section" value="benefits">
    <input type="hidden" name="row_action" value="save">
    <input type="hidden" name="id" value="<?= (int)$benefit['id'] ?>">
    <div class="a-grid2">
      <div class="a-field"><label class="a-label">Icon</label><input class="a-input" name="icon" value="<?= e($benefit['icon']) ?>"></div>
      <div class="a-field"><label class="a-label">Title</label><input class="a-input" name="title" value="<?= e($benefit['title']) ?>"></div>
    </div>
    <div class="a-field"><label class="a-label">Description</label><input class="a-input" name="body" value="<?= e($benefit['body']) ?>"></div>
    <div class="a-actions"><button class="a-btn small" type="submit">Save</button>
      <span class="a-btn ghost small"><?= icon($benefit['icon'], 16) ?></span></div>
  </form>
  <?php endforeach ?>

  <?php elseif ($active === 'reviews'): ?>
  <?php foreach ($reviews as $review): ?>
  <form method="post" class="a-card" style="margin:0 0 12px">
    <?= csrf_field() ?>
    <input type="hidden" name="section" value="reviews">
    <input type="hidden" name="row_action" value="save">
    <input type="hidden" name="id" value="<?= (int)$review['id'] ?>">
    <div class="a-grid2">
      <div class="a-field"><label class="a-label">Name</label><input class="a-input" name="author" value="<?= e($review['author']) ?>"></div>
      <div class="a-field"><label class="a-label">Location</label><input class="a-input" name="location" value="<?= e($review['location']) ?>"></div>
    </div>
    <div class="a-field"><label class="a-label">Quote</label><textarea class="a-textarea" name="quote" rows="3"><?= e($review['quote']) ?></textarea></div>
    <label class="a-label"><input type="checkbox" name="is_published" value="1" <?= (int)$review['is_published'] === 1 ? 'checked' : '' ?>> Published</label>
    <div class="a-actions"><button class="a-btn small" type="submit">Save</button></div>
  </form>
  <?php endforeach ?>

  <?php elseif ($active === 'policies'): ?>
  <?php foreach ($policySections as $item): ?>
  <form method="post" class="a-card" style="margin:0 0 12px">
    <?= csrf_field() ?>
    <input type="hidden" name="section" value="policies">
    <input type="hidden" name="row_action" value="save">
    <input type="hidden" name="id" value="<?= (int)$item['id'] ?>">
    <p class="a-note" style="margin:0 0 8px"><b><?= e($item['policy']) ?></b> · section <?= (int)$item['sort_order'] ?></p>
    <div class="a-field"><label class="a-label">Title</label><input class="a-input" name="title" value="<?= e($item['title']) ?>"></div>
    <div class="a-field"><label class="a-label">Body</label><textarea class="a-textarea" name="body" rows="5"><?= e($item['body']) ?></textarea></div>
    <div class="a-actions"><button class="a-btn small" type="submit">Save</button></div>
  </form>
  <?php endforeach ?>
  <?php endif ?>
</div>
