<?php
/**
 * The activity log, in sentences.
 *
 * The owner opens this when something changed and nobody knows why, so
 * "enquiry.details" and "enquiries #1" are the wrong language here.
 *
 * @var array $entries
 */
$verbs = [
    'enquiry.lock'          => 'locked a booking so nobody could change it',
    'enquiry.unlock'        => 'unlocked a booking to correct something',
    'enquiry.details'       => "corrected a booking's name or number",
    'enquiry.status'        => 'changed where a request stands',
    'enquiry.notes'         => 'wrote an internal note',
    'enquiry.release_seats' => 'put held seats back on sale',
    'enquiry.delete'        => 'deleted a request',
    'booking.create'        => 'took a booking at the desk',
    'settings.update'       => 'changed the settings',
    'package.create'        => 'added a journey',
    'package.update'        => 'changed a journey',
    'package.delete'        => 'deleted a journey',
    'content.create'        => 'added website wording',
    'content.update'        => 'changed website wording',
    'content.delete'        => 'removed website wording',
    'media.upload'          => 'uploaded a photo',
    'media.update'          => "changed a photo's description",
    'media.delete'          => 'removed a photo',
    'user.create'           => 'added somebody to the staff',
    'user.update'           => "changed somebody's access",
    'user.delete'           => "removed somebody's access",
    'departure.create'      => 'opened a departure date',
    'departure.update'      => 'changed a departure date',
    'departure.delete'      => 'removed a departure date',
    'install'               => 'set the site up',
    'login'                 => 'signed in',
];
$things = [
    'enquiries' => 'a booking or message', 'packages' => 'a journey',
    'package_dates' => 'a departure date', 'media' => 'a photo',
    'settings' => 'the settings', 'users' => 'a staff account',
    'pages' => 'a page heading', 'faqs' => 'a question', 'reviews' => 'a review',
    'policy_sections' => 'a policy', 'package_hotels' => 'a hotel',
    'credentials' => 'a promise', 'reasons' => 'a reason', 'how_steps' => 'a step',
];
?>
<div class="a-card">
  <h2>Recent activity</h2>
  <table class="a-table">
    <thead><tr><th>When</th><th>Who</th><th>What happened</th><th>Detail</th></tr></thead>
    <tbody>
      <?php foreach ($entries as $entry): ?>
      <tr>
        <td data-label="When"><?= e(date('j M Y, H:i', strtotime($entry['created_at'] . ' UTC'))) ?></td>
        <td data-label="Who"><?= e($entry['email'] ?? '—') ?></td>
        <td data-label="What happened"><?= e($verbs[$entry['action']] ?? str_replace(['.', '_'], [' ', ' '], $entry['action'])) ?>
          <small style="display:block;color:#6b7280"><?= e($things[$entry['entity']] ?? '') ?></small></td>
        <td data-label="Detail"><?= e($entry['detail']) ?></td>
      </tr>
      <?php endforeach ?>
      <?php if (!$entries): ?>
      <tr><td colspan="4" class="a-note">Nothing has been changed yet.</td></tr>
      <?php endif ?>
    </tbody>
  </table>
</div>
