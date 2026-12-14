<?php
/**
 * The public layout.
 *
 * The built stylesheet and the motion script are the originals from src/, copied
 * in at build time — the design did not change when the rendering did.
 *
 * @var string $content
 * @var string $title
 * @var string $description
 * @var string $bodyClass
 * @var array  $headExtra
 */
$title = $title ?? setting('default_title', 'Nur Al-Haram');
$description = $description ?? setting('default_description', '');
$bodyClass = $bodyClass ?? '';
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title><?= e($title) ?></title>
<meta name="description" content="<?= e($description) ?>">
<meta name="theme-color" content="#0c6b4f">
<link rel="icon" href="<?= e(url('emblem.svg')) ?>" type="image/svg+xml">

<?php if (!empty($canonical)): ?>
<link rel="canonical" href="<?= e($canonical) ?>">
<?php endif ?>
<meta property="og:type" content="website">
<meta property="og:title" content="<?= e($title) ?>">
<meta property="og:description" content="<?= e($description) ?>">
<?php if (!empty($ogImage)): ?>
<meta property="og:image" content="<?= e($ogImage) ?>">
<?php endif ?>

<link rel="stylesheet" href="<?= e(url('assets/site.css')) ?>">
<?php foreach (($headExtra ?? []) as $line): ?>
<?= $line ?>

<?php endforeach ?>
</head>
<body class="<?= e($bodyClass) ?>">
<?php /* #app is the phone frame: fixed height, container-type: size. Inside it
         #main > .screen is the flex column that constrains .screen-scroll.
         Every `100cqh` and every scroll observer depends on this chain, so it
         is part of the design contract, not decoration. */ ?>
<div id="app">
<div id="main">
<?= $content ?>
</div>
</div>

<!-- Motion is the original engine, bound to the same data- attributes. -->
<script src="<?= e(url('assets/motion.js')) ?>" defer></script>
<?php foreach (($scripts ?? []) as $script): ?>
<script src="<?= e(url($script)) ?>" defer></script>
<?php endforeach ?>
</body>
</html>
