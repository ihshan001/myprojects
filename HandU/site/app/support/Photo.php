<?php
/**
 * Every photograph the office uploads becomes a WebP, at the size a page needs.
 *
 * Why WebP: the same picture is typically 25–35% of a JPEG at the same visual
 * quality, and it is supported by every browser this site targets. A phone photo
 * straight off a camera is 3–6 MB; the same picture at 1600px wide as WebP is
 * usually 150–250 kB, which is the difference between a fast page and a slow one.
 *
 * The conversion happens once, on upload, never on a visitor's request. GD does
 * the work — it ships with PHP everywhere and needs no shell command. If GD is
 * missing the upload is still accepted and kept in its original format, because a
 * site that refuses photographs is worse than a site with large ones; the admin
 * is told which happened.
 */

declare(strict_types=1);

namespace App\Support;

final class Photo
{
    /** The widest a full-size photograph is kept. */
    public const FULL_WIDTH = 1600;

    /** The width of the card thumbnail. */
    public const THUMB_WIDTH = 600;

    /** WebP quality. 82 is the point where artefacts stop being visible on a
     *  photograph and the file stops shrinking usefully below it. */
    public const QUALITY = 82;

    /** Is the converter available on this host? */
    public static function available(): bool
    {
        return function_exists('imagewebp') && function_exists('imagecreatefromstring');
    }

    /** The image types this converter can read. */
    public static function readable(): array
    {
        return [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP, IMAGETYPE_GIF];
    }

    /**
     * Convert an uploaded image to WebP and write the two sizes.
     *
     * Returns the facts the caller stores: the file names, the dimensions and
     * how many bytes were saved. On any failure it returns ['ok' => false] and
     * the caller keeps the original file — this never throws into the request.
     *
     * @param string $source  path to the file that arrived
     * @param string $dir     directory to write into
     * @param string $slug    file stem, already unique
     * @return array{ok:bool,file?:string,thumb?:string,width?:int,height?:int,bytes?:int,original_bytes?:int,error?:string}
     */
    public static function toWebp(string $source, string $dir, string $slug): array
    {
        if (!self::available()) {
            return ['ok' => false, 'error' => 'GD is not installed on this host, so images are kept as uploaded.'];
        }

        $raw = @file_get_contents($source);
        if ($raw === false || $raw === '') {
            return ['ok' => false, 'error' => 'The uploaded file could not be read.'];
        }

        // Read by content. A file named .jpg that is really a PNG still converts,
        // and a file that is not an image at all is refused.
        $image = @imagecreatefromstring($raw);
        if (!$image) {
            return ['ok' => false, 'error' => 'That file is not an image GD can read.'];
        }

        // A palette PNG or a GIF needs true colour before scaling, or the resize
        // comes out banded.
        if (!imageistruecolor($image)) {
            imagepalettetotruecolor($image);
        }

        $width = imagesx($image);
        $height = imagesy($image);

        // Photographs from a phone carry their rotation in EXIF, which GD does
        // not apply. Without this a portrait shot lands on its side.
        $image = self::applyExifRotation($image, $source);

        $fullName = $slug . '.webp';
        $fullPath = rtrim($dir, '/') . '/' . $fullName;
        if (!self::write($image, $fullPath, self::FULL_WIDTH)) {
            imagedestroy($image);
            return ['ok' => false, 'error' => 'The image could not be written as WebP.'];
        }

        $thumbName = $slug . '-sm.webp';
        $thumbPath = rtrim($dir, '/') . '/' . $thumbName;
        $thumbWritten = self::write($image, $thumbPath, self::THUMB_WIDTH);

        imagedestroy($image);

        [$finalW, $finalH] = self::dimensions($fullPath) ?: [$width, $height];
        $bytes = (int)@filesize($fullPath);

        return [
            'ok' => true,
            'file' => $fullName,
            'thumb' => $thumbWritten ? $thumbName : '',
            'width' => $finalW,
            'height' => $finalH,
            'bytes' => $bytes,
            'original_bytes' => (int)@filesize($source),
        ];
    }

    /**
     * Scale an image so its width is at most $maxWidth and write it as WebP.
     *
     * A picture already narrower than the target is converted but not enlarged —
     * upscaling invents detail and makes the file bigger for nothing.
     */
    private static function write(\GdImage $image, string $target, int $maxWidth): bool
    {
        $width = imagesx($image);
        $height = imagesy($image);

        if ($width > $maxWidth) {
            $ratio = $maxWidth / $width;
            $newW = $maxWidth;
            $newH = (int)round($height * $ratio);
            $canvas = imagecreatetruecolor($newW, $newH);
            // Keep transparency: a PNG logo converted without this gets a black
            // background.
            imagealphablending($canvas, false);
            imagesavealpha($canvas, true);
            imagecopyresampled($canvas, $image, 0, 0, 0, 0, $newW, $newH, $width, $height);
            $ok = imagewebp($canvas, $target, self::QUALITY);
            imagedestroy($canvas);
            return (bool)$ok;
        }

        return (bool)imagewebp($image, $target, self::QUALITY);
    }

    /** [width, height] of a file, or null. */
    public static function dimensions(string $path): ?array
    {
        $size = @getimagesize($path);
        return $size ? [(int)$size[0], (int)$size[1]] : null;
    }

    /**
     * Turn a stored JPEG/PNG into WebP, in place of the original.
     *
     * Used by the one-off migration for the photographs already in the repo.
     * Returns the new path, or null if nothing was converted.
     */
    public static function convertFile(string $path, int $maxWidth = self::FULL_WIDTH, int $quality = self::QUALITY): ?string
    {
        if (!self::available() || !is_file($path)) {
            return null;
        }
        $info = @getimagesize($path);
        if (!$info || !in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG], true)) {
            return null;
        }
        $raw = @file_get_contents($path);
        $image = $raw === false ? false : @imagecreatefromstring($raw);
        if (!$image) {
            return null;
        }
        if (!imageistruecolor($image)) {
            imagepalettetotruecolor($image);
        }

        $width = imagesx($image);
        $height = imagesy($image);
        $target = preg_replace('/\.(jpe?g|png)$/i', '.webp', $path);

        if ($width > $maxWidth) {
            $ratio = $maxWidth / $width;
            $newW = $maxWidth;
            $newH = (int)round($height * $ratio);
            $canvas = imagecreatetruecolor($newW, $newH);
            imagealphablending($canvas, false);
            imagesavealpha($canvas, true);
            imagecopyresampled($canvas, $image, 0, 0, 0, 0, $newW, $newH, $width, $height);
            $ok = imagewebp($canvas, $target, $quality);
            imagedestroy($canvas);
        } else {
            $ok = imagewebp($image, $target, $quality);
        }
        imagedestroy($image);

        return $ok ? $target : null;
    }

    /**
     * Read the EXIF orientation and rotate the image to match, so a photograph
     * taken in portrait is not shown on its side.
     */
    private static function applyExifRotation(\GdImage $image, string $source): \GdImage
    {
        if (!function_exists('exif_read_data')) {
            return $image;
        }
        $exif = @exif_read_data($source);
        $orientation = (int)($exif['Orientation'] ?? 1);
        $angle = match ($orientation) {
            3 => 180,
            6 => -90,
            8 => 90,
            default => 0,
        };
        if ($angle === 0) {
            return $image;
        }
        $rotated = imagerotate($image, $angle, 0);
        if ($rotated === false) {
            return $image;
        }
        imagedestroy($image);
        return $rotated;
    }

    /** "240 kB" — for telling the office what the conversion saved. */
    public static function human(int $bytes): string
    {
        if ($bytes >= 1048576) {
            return round($bytes / 1048576, 1) . ' MB';
        }
        if ($bytes >= 1024) {
            return round($bytes / 1024) . ' kB';
        }
        return $bytes . ' B';
    }
}
