<?php
/**
 * The launcher.
 *
 * Not a menu of database tables — a menu of jobs. "Take a booking", "add a
 * journey", "change what the homepage says": the things a person actually
 * decides to do, each one a tile with a line under it saying what it is for.
 * On a phone this is the More tab in the dock; on a desktop it is a second way
 * in for anybody who does not think in nouns.
 *
 * @var string $role
 * @var array  $counts
 */
$tiles = [
  [
    'Work', [
      ['Take a booking', 'Someone on the phone, right now', 'admin/booking/new', 'PhoneCall', 'bookings.respond', ''],
      ['Bookings', 'Every request, pending first', 'admin/enquiries?kind=booking', 'Mail', 'bookings.view',
        ($counts['pending'] ?? 0) > 0 ? $counts['pending'] . ' waiting' : ''],
      ['Messages', 'Questions from the contact form', 'admin/enquiries?kind=contact', 'CircleHelp', 'bookings.view', ''],
      ['The diary', 'Every departure date, all packages', 'admin/departures', 'CalendarDays', 'packages.view', ''],
    ],
  ],
  [
    'What you sell', [
      ['Packages', 'What you sell, with prices and photos', 'admin/packages', 'Store', 'packages.view', ''],
      ['Journey types', 'Hajj, Umrah, and anything else you sell', 'admin/journeys', 'Compass', 'packages.view', ''],
      ['Photos', 'The picture library', 'admin/media', 'Images', 'photos.edit', ''],
    ],
  ],
  [
    'What the site says', [
      ['Website words', 'Headings, questions, promises, policies', 'admin/content', 'PencilLine', 'content.view', ''],
      ['Settings', 'Contact details, prices, booking alerts', 'admin/settings', 'Tag', 'settings.edit', ''],
    ],
  ],
  [
    'The office', [
      ['Staff', 'Who can sign in and what they may do', 'admin/users', 'Users', 'users.edit', ''],
      ['Activity', 'Everything anybody changed', 'admin/audit', 'ClipboardList', 'users.edit', ''],
    ],
  ],
];
?>
<?php if (!empty($counts['pending'])): ?>
<?php /* The one thing that cannot wait sits at the top, above the launcher. */ ?>
<a class="a-callto" href="<?= e(url('admin/enquiries?kind=booking&status=new')) ?>">
  <span class="a-callto-n"><?= (int)$counts['pending'] ?></span>
  <span class="a-callto-t"><b><?= (int)$counts['pending'] === 1 ? 'person is' : 'people are' ?> waiting for a call back</b>
    <small>Their seats are held until you answer.</small></span>
  <?= icon('ChevronRight', 18) ?>
</a>
<?php endif ?>

<?php foreach ($tiles as [$groupName, $items]): ?>
<?php $items = array_values(array_filter($items, fn($t) => App\Data\Users::can($role, $t[4]))); ?>
<?php if (!$items) { continue; } ?>
<h2 class="a-launchgroup"><?= e($groupName) ?></h2>
<div class="a-launchgrid">
  <?php foreach ($items as [$label, $what, $href, $glyph, $ability, $badge]): ?>
  <a class="a-launch" href="<?= e(url($href)) ?>">
    <span class="a-launchicon"><?= icon($glyph, 22) ?></span>
    <span class="a-launchtext">
      <b><?= e($label) ?><?= $badge ? ' <em class="a-launchbadge">' . e($badge) . '</em>' : '' ?></b>
      <small><?= e($what) ?></small>
    </span>
  </a>
  <?php endforeach ?>
</div>
<?php endforeach ?>

<?php if (App\Data\Users::gated()): ?>
<form method="post" action="<?= e(url('admin/logout')) ?>" style="margin-top:26px">
  <?= csrf_field() ?>
  <button class="a-btn ghost" type="submit" style="width:100%;justify-content:center">Sign out</button>
</form>
<?php endif ?>
