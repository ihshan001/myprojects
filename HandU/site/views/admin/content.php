<?php
/** @var string $section @var array $pages @var array $faqs @var array $benefits @var array $reviews @var array $policySections */
$tabs = [
  'pages'    => 'Page headings',
  'faqs'     => 'FAQs',
  'promises' => 'What we promise',
  'reasons'  => 'Why choose us',
  'steps'    => 'How it works',
  'benefits' => 'Home benefits',
  'reviews'  => 'Reviews',
  'hotels'   => 'Hotels',
  'policies' => 'Policies',
];
$active = $section !== '' && isset($tabs[$section]) ? $section : 'pages';
?>
<?php /* One control, one row: nine loose buttons wrap into a wall of identical
         shapes, which is exactly what makes a screen feel complicated. On a
         phone the row scrolls sideways, like the tabs in an app. */ ?>
<div class="a-segwrap">
  <nav class="a-seg" aria-label="What to edit">
    <?php foreach ($tabs as $key => $label): ?>
    <a href="<?= e(url('admin/content/' . $key)) ?>" <?= $active === $key ? 'aria-current="page"' : '' ?>><?= e($label) ?></a>
    <?php endforeach ?>
  </nav>
</div>
<div class="a-card">

  <?php if ($active === 'pages'): ?>
  <p class="a-note" style="margin-bottom:14px">
    The heading a page shows, the line under it, and the wording Google shows in a
    search result. The home screen's big headline lives in
    <a href="<?= e(url('admin/settings')) ?>">Settings</a>.
  </p>
  <?php foreach ($pages as $page): ?>
  <details class="a-row" <?= $page['slug'] === 'home' ? 'open' : '' ?>>
    <summary><span><?= e($page['title']) ?></span>
      <small style="color:#6b7280"><?= e($page['slug'] === 'home' ? 'Home page' : $page['slug']) ?></small></summary>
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
        <div class="a-field"><label class="a-label">Title in a Google result</label>
          <input class="a-input" name="meta_title" value="<?= e($page['meta_title']) ?>">
          <p class="a-note">About 60 characters. Leave empty to use the heading.</p></div>
        <div class="a-field"><label class="a-label">Line under it in a Google result</label>
          <textarea class="a-textarea" name="meta_description" rows="2"><?= e($page['meta_description']) ?></textarea>
          <p class="a-note">About 155 characters. This is what makes someone click.</p></div>
      </div>
      <label class="a-check"><input type="checkbox" name="is_published" value="1" <?= (int)$page['is_published'] === 1 ? 'checked' : '' ?>> Show this page on the website</label>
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
      <?= App\Support\View::partial('icon-picker', ['name' => 'icon', 'value' => (string)$benefit['icon'], 'id' => 'benefit-icon-' . (int)$benefit['id']]) ?>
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

  <?php elseif ($active === 'promises'): ?>
  <?php foreach ($credentials as $item): ?>
  <form method="post" class="a-card" style="margin:0 0 12px">
    <?= csrf_field() ?>
    <input type="hidden" name="section" value="promises">
    <input type="hidden" name="row_action" value="save">
    <input type="hidden" name="id" value="<?= (int)$item['id'] ?>">
    <div class="a-grid2">
      <?= App\Support\View::partial('icon-picker', ['name' => 'icon', 'value' => (string)$item['icon'], 'id' => 'promise-icon-' . (int)$item['id']]) ?>
      <div class="a-field"><label class="a-label">Order</label>
        <input class="a-input" type="number" name="sort_order" value="<?= (int)$item['sort_order'] ?>"></div>
    </div>
    <div class="a-field"><label class="a-label">Title</label><input class="a-input" name="title" value="<?= e($item['title']) ?>"></div>
    <div class="a-field"><label class="a-label">Detail</label><textarea class="a-textarea" name="detail" rows="2"><?= e($item['detail']) ?></textarea></div>
    <div class="a-actions"><button class="a-btn small" type="submit">Save</button></div>
  </form>
  <form method="post" style="margin:-6px 0 12px"><?= csrf_field() ?>
    <input type="hidden" name="section" value="promises">
    <input type="hidden" name="row_action" value="delete">
    <input type="hidden" name="id" value="<?= (int)$item['id'] ?>">
    <button class="a-btn danger small" type="submit" onclick="return confirm('Remove this promise?')">Remove</button></form>
  <?php endforeach ?>
  <div class="a-card">
    <h2>Add a promise</h2>
    <form method="post">
      <?= csrf_field() ?>
      <input type="hidden" name="section" value="promises">
      <input type="hidden" name="row_action" value="create">
      <div class="a-grid2">
        <?= App\Support\View::partial('icon-picker', ['name' => 'icon', 'value' => 'ShieldCheck', 'id' => 'promise-icon-new']) ?>
        <div class="a-field"><label class="a-label">Title</label><input class="a-input" name="title" required></div>
      </div>
      <div class="a-field"><label class="a-label">Detail</label><textarea class="a-textarea" name="detail" rows="2"></textarea></div>
      <div class="a-actions"><button class="a-btn" type="submit">Add</button></div>
    </form>
  </div>

  <?php elseif ($active === 'reasons'): ?>
  <p class="a-note" style="margin-bottom:14px">The short list under “Why choose us”, each with an icon and a few words.</p>
  <?php foreach ($reasons as $item): ?>
  <form method="post" class="a-card" style="margin:0 0 12px">
    <?= csrf_field() ?>
    <input type="hidden" name="section" value="reasons">
    <input type="hidden" name="row_action" value="save">
    <input type="hidden" name="id" value="<?= (int)$item['id'] ?>">
    <div class="a-grid2">
      <?= App\Support\View::partial('icon-picker', ['name' => 'icon', 'value' => (string)$item['icon'], 'id' => 'reason-icon-' . (int)$item['id']]) ?>
      <div class="a-field"><label class="a-label">Words</label><input class="a-input" name="label" value="<?= e($item['label']) ?>"></div>
      <div class="a-field"><label class="a-label">Order</label><input class="a-input" type="number" name="sort_order" value="<?= (int)$item['sort_order'] ?>"></div>
    </div>
    <div class="a-actions"><button class="a-btn small" type="submit">Save</button></div>
  </form>
  <?php endforeach ?>
  <div class="a-card">
    <h2>Add a reason</h2>
    <form method="post">
      <?= csrf_field() ?>
      <input type="hidden" name="section" value="reasons">
      <input type="hidden" name="row_action" value="create">
      <div class="a-grid2">
        <?= App\Support\View::partial('icon-picker', ['name' => 'icon', 'value' => 'Check', 'id' => 'reason-icon-new']) ?>
        <div class="a-field"><label class="a-label">Words</label><input class="a-input" name="label" required></div>
      </div>
      <div class="a-actions"><button class="a-btn" type="submit">Add</button></div>
    </form>
  </div>

  <?php elseif ($active === 'steps'): ?>
  <p class="a-note" style="margin-bottom:14px">The numbered “how it works” steps: pick a package, we confirm, you travel.</p>
  <?php foreach ($howSteps as $item): ?>
  <form method="post" class="a-card" style="margin:0 0 12px">
    <?= csrf_field() ?>
    <input type="hidden" name="section" value="steps">
    <input type="hidden" name="row_action" value="save">
    <input type="hidden" name="id" value="<?= (int)$item['id'] ?>">
    <div class="a-grid2">
      <?= App\Support\View::partial('icon-picker', ['name' => 'icon', 'value' => (string)$item['icon'], 'id' => 'step-icon-' . (int)$item['id']]) ?>
      <div class="a-field"><label class="a-label">Title</label><input class="a-input" name="title" value="<?= e($item['title']) ?>"></div>
      <div class="a-field"><label class="a-label">Order</label><input class="a-input" type="number" name="sort_order" value="<?= (int)$item['sort_order'] ?>"></div>
    </div>
    <div class="a-field"><label class="a-label">What happens</label><textarea class="a-textarea" name="body" rows="2"><?= e($item['body']) ?></textarea></div>
    <div class="a-actions"><button class="a-btn small" type="submit">Save</button></div>
  </form>
  <?php endforeach ?>
  <div class="a-card">
    <h2>Add a step</h2>
    <form method="post">
      <?= csrf_field() ?>
      <input type="hidden" name="section" value="steps">
      <input type="hidden" name="row_action" value="create">
      <div class="a-grid2">
        <?= App\Support\View::partial('icon-picker', ['name' => 'icon', 'value' => 'Plane', 'id' => 'step-icon-new']) ?>
        <div class="a-field"><label class="a-label">Title</label><input class="a-input" name="title" required></div>
      </div>
      <div class="a-field"><label class="a-label">What happens</label><textarea class="a-textarea" name="body" rows="2"></textarea></div>
      <div class="a-actions"><button class="a-btn" type="submit">Add</button></div>
    </form>
  </div>

  <?php elseif ($active === 'hotels'): ?>
  <p class="a-note" style="margin-bottom:14px">
    The hotels shown on each package page. A package with none shows no hotel block at all.
  </p>
  <?php foreach ($hotelPackages as $package): ?>
  <div class="a-card" style="margin:0 0 14px">
    <h2><?= e($package['name']) ?></h2>
    <?php if ($package['hotels']): ?>
    <table class="a-table" style="margin-bottom:10px">
      <thead><tr><th>City</th><th>Hotel</th><th>Stars</th><th>Where it is</th><th>Order</th><th></th></tr></thead>
      <tbody>
        <?php foreach ($package['hotels'] as $hotel): ?>
        <tr>
          <td data-label="City">
            <input class="a-input" name="city" value="<?= e($hotel['city']) ?>" form="h-<?= (int)$hotel['id'] ?>">
          </td>
          <td data-label="Hotel">
            <input class="a-input" name="name" value="<?= e($hotel['name']) ?>" form="h-<?= (int)$hotel['id'] ?>">
          </td>
          <td data-label="Stars">
            <input class="a-input" style="width:64px" type="number" min="1" max="5" name="stars" value="<?= (int)$hotel['stars'] ?>" form="h-<?= (int)$hotel['id'] ?>">
          </td>
          <td data-label="Where it is">
            <input class="a-input" name="distance_note" value="<?= e($hotel['distance_note']) ?>" placeholder="200 m from the Haram" form="h-<?= (int)$hotel['id'] ?>">
          </td>
          <td data-label="Order">
            <input class="a-input" style="width:64px" type="number" name="sort_order" value="<?= (int)$hotel['sort_order'] ?>" form="h-<?= (int)$hotel['id'] ?>">
          </td>
          <td data-label="">
            <form method="post" id="h-<?= (int)$hotel['id'] ?>" class="a-inline-form">
              <?= csrf_field() ?>
              <input type="hidden" name="section" value="hotels">
              <input type="hidden" name="row_action" value="save">
              <input type="hidden" name="id" value="<?= (int)$hotel['id'] ?>">
              <button class="a-btn small" type="submit">Save</button>
            </form>
            <form method="post" class="a-inline-form" onsubmit="return confirm('Remove this hotel?')">
              <?= csrf_field() ?>
              <input type="hidden" name="section" value="hotels">
              <input type="hidden" name="row_action" value="delete">
              <input type="hidden" name="id" value="<?= (int)$hotel['id'] ?>">
              <button class="a-btn danger small" type="submit">Remove</button>
            </form>
          </td>
        </tr>
        <?php endforeach ?>
      </tbody>
    </table>
    <?php else: ?>
    <p class="a-note">No hotels listed.</p>
    <?php endif ?>
    <form method="post" class="a-actions" style="align-items:flex-end">
      <?= csrf_field() ?>
      <input type="hidden" name="section" value="hotels">
      <input type="hidden" name="row_action" value="create">
      <input type="hidden" name="package_id" value="<?= (int)$package['id'] ?>">
      <div class="a-field" style="margin:0"><label class="a-label">City</label>
        <select class="a-select" name="city"><option>Makkah</option><option>Madinah</option></select></div>
      <div class="a-field" style="margin:0"><label class="a-label">Hotel name</label>
        <input class="a-input" name="name" required></div>
      <div class="a-field" style="margin:0;max-width:80px"><label class="a-label">Stars</label>
        <input class="a-input" type="number" min="1" max="5" name="stars" value="4"></div>
      <div class="a-field" style="margin:0"><label class="a-label">Where it is</label>
        <input class="a-input" name="distance_note" placeholder="200 m from the Haram"></div>
      <button class="a-btn small" type="submit">Add hotel</button>
    </form>
  </div>
  <?php endforeach ?>
  <?php endif ?>
</div>
<?php if (in_array($active, ['benefits', 'promises', 'reasons', 'steps'], true)): ?>
<?= App\Support\View::partial('icon-dialog') ?>
<?php endif ?>
