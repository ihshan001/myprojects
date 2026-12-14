<?php
/**
 * The image pipeline: every format in, WebP out.
 *
 * Run: node tools/php-run.cjs site/tests/photo.php --seed
 */

$failures = 0;
function check(string $label, mixed $actual, mixed $expected): void
{
    global $failures;
    $ok = $actual === $expected;
    if (!$ok) {
        $failures++;
    }
    printf("  %s %s%s\n", $ok ? 'ok  ' : 'FAIL', $label, $ok ? '' : ' — got ' . var_export($actual, true) . ', expected ' . var_export($expected, true));
}

use App\Support\Photo;

check('GD with WebP is present', Photo::available(), true);
check('  JPEG, PNG, GIF and WebP are accepted', Photo::readable(), [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP, IMAGETYPE_GIF]);

$dir = '/storage/photo-test';
@mkdir($dir, 0775, true);
foreach (glob($dir . '/*') ?: [] as $old) {
    @unlink($old);
}

// --- Build one source image in each format, with real content and a size that
//     forces the max-width rule to bite (2400px wide).
$build = static function (int $format): string {
    $im = imagecreatetruecolor(2400, 1500);
    imagesavealpha($im, true);
    $clear = imagecolorallocatealpha($im, 0, 0, 0, 127);
    imagefill($im, 0, 0, $clear);
    for ($i = 0; $i < 60; $i++) {
        $colour = imagecolorallocatealpha($im, ($i * 37) % 256, ($i * 91) % 256, ($i * 53) % 256, 0);
        imagefilledellipse($im, 40 + $i * 39, 200 + ($i * 137) % 1100, 140, 140, $colour);
    }
    $path = match ($format) {
        IMAGETYPE_JPEG => '/storage/src.jpg',
        IMAGETYPE_PNG => '/storage/src.png',
        IMAGETYPE_GIF => '/storage/src.gif',
        IMAGETYPE_WEBP => '/storage/src.webp',
    };
    match ($format) {
        IMAGETYPE_JPEG => imagejpeg($im, $path, 92),
        IMAGETYPE_PNG => imagepng($im, $path),
        IMAGETYPE_GIF => imagegif($im, $path),
        IMAGETYPE_WEBP => imagewebp($im, $path, 95),
    };
    return $path;
};

foreach ([IMAGETYPE_JPEG => 'JPEG', IMAGETYPE_PNG => 'PNG', IMAGETYPE_GIF => 'GIF', IMAGETYPE_WEBP => 'WebP'] as $format => $name) {
    $source = $build($format);
    $before = (int)filesize($source);
    $slug = 'test-' . strtolower($name);
    $result = Photo::toWebp($source, $dir, $slug);

    check($name . ' converts', $result['ok'], true);
    if (!$result['ok']) {
        continue;
    }
    check('  stored as .webp', str_ends_with($result['file'], '.webp'), true);
    check('  a small copy too', str_ends_with((string)$result['thumb'], '-sm.webp'), true);
    check('  both files exist', is_file($dir . '/' . $result['file']) && is_file($dir . '/' . $result['thumb']), true);
    check('  capped at ' . Photo::FULL_WIDTH . 'px wide', $result['width'], Photo::FULL_WIDTH);
    check('  the small copy at ' . Photo::THUMB_WIDTH . 'px', (Photo::dimensions($dir . '/' . $result['thumb'])[0] ?? 0), Photo::THUMB_WIDTH);
    check('  smaller than the original', $result['bytes'] < $before, true);
    check('  the original size is reported', $result['original_bytes'], $before);
    check('  readable back as WebP', (Photo::dimensions($dir . '/' . $result['file'])[0] ?? 0), Photo::FULL_WIDTH);
}

// --- A 4 MB phone photograph lands small enough to load over a slow connection.
$big = imagecreatetruecolor(4000, 3000);
for ($i = 0; $i < 4000; $i += 20) {
    $c = imagecolorallocate($big, ($i * 7) % 256, ($i * 13) % 256, ($i * 29) % 256);
    imagefilledrectangle($big, $i, 0, $i + 19, 3000, $c);
}
imagejpeg($big, '/storage/phone.jpg', 100);
$phoneBytes = (int)filesize('/storage/phone.jpg');
$phone = Photo::toWebp('/storage/phone.jpg', $dir, 'phone');
check('a phone photograph converts', $phone['ok'], true);
check('  under 400 kB after conversion', $phone['bytes'] < 400_000, true);
printf("       %s → %s (%.0f%% smaller)\n", Photo::human($phoneBytes), Photo::human((int)$phone['bytes']),
    100 * (1 - (int)$phone['bytes'] / max(1, $phoneBytes)));

// --- Transparency survives: the top-left corner of the source was never
//     painted, so it is alpha 127 in the WebP too.
$transparent = Photo::toWebp('/storage/src.png', $dir, 'alpha');
check('a PNG with transparency converts', $transparent['ok'], true);
$alpha = @imagecreatefromwebp($dir . '/' . $transparent['file']);
if ($alpha) {
    $corner = imagecolorat($alpha, 2, 2);
    // Sample the middle of the first painted circle rather than a guessed
    // coordinate, so the check cannot pass by luck on an empty area.
    $painted = imagecolorat($alpha, 40, 200);
    $clear = 0;
    $solid = 0;
    for ($y = 0; $y < imagesy($alpha); $y += 17) {
        for ($x = 0; $x < imagesx($alpha); $x += 17) {
            $a = (imagecolorat($alpha, $x, $y) >> 24) & 0x7f;
            if ($a > 100) { $clear++; } elseif ($a < 20) { $solid++; }
        }
    }
    check('  the clear corner is still clear', (($corner >> 24) & 0x7f) > 100, true);
    check('  the painted part is still solid', (($painted >> 24) & 0x7f) < 20, true);
    check('  both clear and painted pixels survive', $clear > 50 && $solid > 50, true);
    imagedestroy($alpha);
} else {
    check('  the WebP reads back', false, true);
}

// --- Failure is a message, never an exception.
$notImage = '/storage/not-an-image.txt';
file_put_contents($notImage, 'this is not a picture');
$bad = Photo::toWebp($notImage, $dir, 'bad');
check('a non-image is refused, not fatal', $bad['ok'], false);
check('  with something a person can read', strlen((string)$bad['error']) > 10, true);

check('a missing file is refused', (Photo::toWebp('/storage/nope.jpg', $dir, 'nope'))['ok'], false);
check('sizes are human', Photo::human(1536), '2 kB');
check('  kilobytes', Photo::human(251658), '246 kB');
check('  megabytes', Photo::human(4194304), '4 MB');

echo $failures === 0 ? "\nPASS — every image becomes WebP and gets smaller\n" : "\nFAIL — $failures problem(s)\n";
