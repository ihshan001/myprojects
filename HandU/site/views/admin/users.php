<?php /** @var array $users @var array $user */ ?>
<div class="a-card">
  <table class="a-table">
    <thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Active</th><th>Last sign-in</th><th></th></tr></thead>
    <tbody>
      <?php foreach ($users as $account): ?>
      <tr>
        <td data-label="Email"><?= e($account['email']) ?><?= (int)$account['id'] === (int)$user['id'] ? ' <span class="a-pill booked">you</span>' : '' ?></td>
        <td data-label="Name"><?= e($account['name']) ?></td>
        <td data-label="Role"><?= e($account['role']) ?></td>
        <td data-label="Active"><?= (int)$account['is_active'] === 1 ? '✓' : '—' ?></td>
        <td data-label="Last sign-in"><?= e($account['last_login_at'] ?? 'never') ?></td>
        <td data-label="" style="white-space:nowrap">
          <form method="post" class="a-inline"><?= csrf_field() ?>
            <input type="hidden" name="action" value="toggle"><input type="hidden" name="id" value="<?= (int)$account['id'] ?>">
            <button class="a-btn ghost small" type="submit"><?= (int)$account['is_active'] === 1 ? 'Disable' : 'Enable' ?></button></form>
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
  <h2>Add an account</h2>
  <form method="post" class="a-grid2">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="create">
    <div class="a-field"><label class="a-label">Email</label><input class="a-input" type="email" name="email" required></div>
    <div class="a-field"><label class="a-label">Name</label><input class="a-input" name="name"></div>
    <div class="a-field"><label class="a-label">Password</label><input class="a-input" type="password" name="password" minlength="10" required>
      <p class="a-note">At least 10 characters.</p></div>
    <div class="a-field" style="display:flex;align-items:flex-end"><button class="a-btn" type="submit">Create account</button></div>
  </form>
</div>
