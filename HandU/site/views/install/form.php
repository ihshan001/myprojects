<?php /** @var array $requirements @var array $errors */ ?>
<div class="screen screen-scroll">
  <header class="screen-head">
    <h1>Install</h1>
    <p>Set up the database and the first admin account. This runs once.</p>
  </header>
  <div class="inset-screen">
    <?php foreach ($errors as $error): ?>
    <div class="error-box" role="alert"><?= icon('CircleAlert', 18) ?><?= e($error) ?></div>
    <?php endforeach ?>

    <section class="policy-block">
      <h2>Server requirements</h2>
      <dl class="data-rows">
        <?php foreach ($requirements as $check): ?>
        <div><dt><?= $check['ok'] ? '✓' : '✗' ?> <?= e($check['label']) ?></dt><dd><?= e($check['value']) ?></dd></div>
        <?php endforeach ?>
      </dl>
      <?php
      // A requirement is fatal only when it is both failed and required; the
      // installer marks optional ones so a host without GD can still proceed.
      $blocking = array_values(array_filter($requirements, fn($c) => !$c['ok'] && ($c['required'] ?? true)));
      ?>
      <?php if ($blocking !== []): ?>
      <p class="d-note">Fix the items marked ✗ before continuing. Ask your host to enable the extension.</p>
      <?php endif ?>
    </section>

    <form class="form-stack" method="post">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="install">
      <h2 class="form-heading">Database</h2>
      <label class="field"><span>Type</span>
        <span class="select-wrap">
          <select class="control" name="driver">
            <option value="mysql" selected>MySQL (your cPanel database)</option>
            <option value="sqlite">SQLite (single file, for a demo)</option>
          </select>
          <?= icon('ChevronDown', 17) ?>
        </span>
        <small class="d-note">Use MySQL for the live site. SQLite needs no server and is only for trying it out.</small>
      </label>
      <label class="field"><span>Host</span><input class="control" name="host" value="localhost"></label>
      <label class="field"><span>Port</span><input class="control" name="port" value="3306" inputmode="numeric"></label>
      <label class="field"><span>Database name</span><input class="control" name="name"></label>
      <label class="field"><span>Username</span><input class="control" name="user"></label>
      <label class="field"><span>Password</span><input class="control" type="password" name="pass"></label>
      <label class="field"><span>SQLite file (only for SQLite)</span>
        <input class="control" name="sqlite_path" value="storage/database.sqlite">
        <small class="d-note">Created automatically. Keep it inside <code>storage/</code>.</small></label>
      <p class="d-note">Create the MySQL database in cPanel → MySQL Databases first, and grant the user all privileges on it.</p>

      <h2 class="form-heading">Site</h2>
      <label class="field"><span>Subfolder (leave blank if at the domain root)</span>
        <input class="control" name="base_path" placeholder="/demo">
        <small class="d-note">For example <code>/demo</code> if the site is at <code>yoursite.com/demo/</code>. Getting this wrong makes every image 404.</small></label>
      <label class="consent">
        <input type="checkbox" name="seed" value="1" checked>
        <span>Include the sample catalogue (7 packages, FAQs, gallery, copy). Recommended for a first install — everything is editable afterwards.</span>
      </label>

      <h2 class="form-heading">Admin account</h2>
      <label class="field"><span>Email</span><input class="control" type="email" name="email" required autocomplete="username"></label>
      <label class="field"><span>Password</span><input class="control" type="password" name="admin_pass" required minlength="10" autocomplete="new-password">
        <small class="d-note">At least 10 characters. Stored as a bcrypt/argon2 hash, never in plain text.</small></label>

      <?= button('Install Now', ['type' => 'submit', 'block' => true, 'size' => 'lg']) ?>
    </form>
  </div>
</div>
