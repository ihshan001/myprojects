<?php
/**
 * Staff accounts.
 *
 * Two roles beyond the owner, named for what the person does rather than for a
 * permission system: someone who answers bookings, and someone who also runs
 * the site. The owner is the only one who can change prices in Settings or add
 * accounts — which is the separation a small office actually needs.
 *
 * @var array $users @var array $user
 */
$roles = [
  'owner'  => ['Owner', 'Everything, including settings, prices and staff.'],
  'manager' => ['Office manager', 'Packages, dates, photos and all the website words. Not settings or staff.'],
  'staff'  => ['Bookings only', 'Read and answer bookings and messages. Cannot change packages or the site.'],
];
$label = static fn(string $role): string => $roles[$role][0] ?? ucfirst($role);
?>
<div class="a-card">
  <h2>Who can sign in</h2>
  <p class="a-note" style="margin-top:0">
    Everyone here can open the back office. What they can do depends on their role, so a new
    receptionist cannot delete a package by accident.
  </p>
  <table class="a-table">
    <thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Active</th><th>Last sign-in</th><th></th></tr></thead>
    <tbody>
      <?php foreach ($users as $account): ?>
      <tr>
        <td data-label="Email"><?= e($account['email']) ?><?= (int)$account['id'] === (int)$user['id'] ? ' <span class="a-pill booked">you</span>' : '' ?></td>
        <td data-label="Name"><?= e($account['name']) ?></td>
        <td data-label="Role"><?= e($label((string)$account['role'])) ?></td>
        <td data-label="Active"><?= (int)$account['is_active'] === 1 ? 'yes' : 'no' ?></td>
        <td data-label="Last sign-in"><?= $account['last_login_at'] ? e(date('j M Y, H:i', strtotime($account['last_login_at'] . ' UTC'))) : 'never' ?></td>
        <td data-label="" style="white-space:nowrap">
          <?php if ((int)$account['id'] !== (int)$user['id']): ?>
          <form method="post" class="a-inline"><?= csrf_field() ?>
            <input type="hidden" name="action" value="toggle"><input type="hidden" name="id" value="<?= (int)$account['id'] ?>">
            <button class="a-btn ghost small" type="submit"><?= (int)$account['is_active'] === 1 ? 'Turn off' : 'Turn on' ?></button></form>
          <?php endif ?>
          <form method="post" class="a-inline" style="display:inline-flex;gap:4px">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="password"><input type="hidden" name="id" value="<?= (int)$account['id'] ?>">
            <input class="a-input" style="width:130px" type="password" name="password" placeholder="new password" minlength="10">
            <button class="a-btn ghost small" type="submit">Set</button></form>
        </td>
      </tr>
      <?php endforeach ?>
    </tbody>
  </table>
</div>

<div class="a-card">
  <h2>Add someone</h2>
  <form method="post">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="create">
    <div class="a-grid2">
      <div class="a-field"><label class="a-label" for="u-email">Their email</label>
        <input class="a-input" id="u-email" type="email" name="email" required placeholder="name@nuralharam.com"></div>
      <div class="a-field"><label class="a-label" for="u-name">Their name</label>
        <input class="a-input" id="u-name" name="name" placeholder="Fathima"></div>
      <div class="a-field"><label class="a-label" for="u-pass">A temporary password</label>
        <input class="a-input" id="u-pass" type="password" name="password" minlength="10" required>
        <p class="a-note">At least 10 characters. Give it to them, and change it later here.</p></div>
      <div class="a-field"><label class="a-label" for="u-role">What they do</label>
        <select class="a-select" id="u-role" name="role">
          <?php foreach ($roles as $key => [$name, $why]): ?>
          <option value="<?= e($key) ?>" <?= $key === 'staff' ? 'selected' : '' ?>><?= e($name) ?> — <?= e($why) ?></option>
          <?php endforeach ?>
        </select></div>
    </div>
    <div class="a-actions"><button class="a-btn" type="submit">Create the account</button></div>
  </form>
</div>

<div class="a-card">
  <h2>What each role can do</h2>
  <table class="a-table">
    <thead><tr><th>Role</th><th>Can do</th></tr></thead>
    <tbody>
      <?php foreach ($roles as $key => [$name, $why]): ?>
      <tr><td data-label="Role"><b><?= e($name) ?></b></td><td data-label="Can do"><?= e($why) ?></td></tr>
      <?php endforeach ?>
    </tbody>
  </table>
</div>
