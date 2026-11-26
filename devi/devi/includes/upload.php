<?php
/**
 * DEVI BANGLES — IMAGE UPLOAD + AUTOMATIC WEBP CONVERSION
 * ----------------------------------------------------------------------------
 * When the shop owner uploads a product / category photo in the CMS, it is:
 *   1. validated (type, size),
 *   2. decoded from JPEG / PNG / GIF / WEBP,
 *   3. resized down to a max dimension (default 1200px, editable),
 *   4. re-encoded as WebP (quality 82) and saved under /images/<folder>/,
 *   5. the ORIGINAL is discarded — only the WebP is kept and stored in the DB.
 * Requires the PHP GD extension with WebP support (php-gd).
 * ----------------------------------------------------------------------------
 */

class ImageUploader
{
    public const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

    /**
     * Single source of truth for upload destinations. The CMS offers exactly
     * these folders, and cms/api.php accepts exactly these — anything else is
     * rejected instead of being quietly redirected to `misc` (which is how
     * hero / heritage / logo photos used to end up in the wrong folder).
     */
    public const FOLDERS = ['products', 'categories', 'hero', 'heritage', 'logo', 'misc'];

    private string $baseDir;

    public function __construct(?string $baseDir = null)
    {
        $this->baseDir = $baseDir ?: dirname(__DIR__) . '/images';
    }

    /** Absolute path of the images root (used by check.php). */
    public function baseDir(): string
    {
        return $this->baseDir;
    }

    /**
     * Validates a folder name. Returns the folder, or null when it is not one
     * of FOLDERS. Slashes and dots are stripped first, so no value can ever
     * escape the images directory.
     */
    public static function normalizeFolder(?string $folder): ?string
    {
        $folder = strtolower(trim((string) $folder));
        $folder = preg_replace('/[^a-z0-9_-]+/', '', $folder);
        return in_array($folder, self::FOLDERS, true) ? $folder : null;
    }

    /**
     * Handle an uploaded file ($_FILES entry) and return the public path
     * (e.g. "images/products/bangle-009.webp").
     *
     * @param array  $file      $_FILES element
     * @param string $folder    sub-folder under /images (see self::FOLDERS)
     * @param string $basename  suggested base name (slugified + uniqid appended)
     */
    public function uploadWebp(array $file, string $folder = 'products', string $basename = 'image'): array
    {
        // Reject unknown destinations loudly instead of silently using `misc`.
        $folder = self::normalizeFolder($folder);
        if ($folder === null) {
            return [
                'ok'    => false,
                'error' => 'Unknown destination folder. Allowed: ' . implode(', ', self::FOLDERS) . '.',
            ];
        }

        if (!isset($file['error']) || is_array($file['error'])) {
            return ['ok' => false, 'error' => 'Invalid upload.'];
        }
        if ($file['error'] !== UPLOAD_ERR_OK) {
            $msgs = [
                UPLOAD_ERR_INI_SIZE => 'File exceeds the server upload limit.',
                UPLOAD_ERR_FORM_SIZE => 'File exceeds the form size limit.',
                UPLOAD_ERR_PARTIAL => 'Upload was interrupted. Please try again.',
                UPLOAD_ERR_NO_FILE => 'No file was selected.',
            ];
            return ['ok' => false, 'error' => $msgs[$file['error']] ?? 'Upload failed.'];
        }
        if ($file['size'] > self::MAX_BYTES) {
            return ['ok' => false, 'error' => 'File is too large (max 8 MB).'];
        }

        $tmp = (string) ($file['tmp_name'] ?? '');
        if ($tmp === '' || !is_uploaded_file($tmp)) {
            return ['ok' => false, 'error' => 'Invalid upload source.'];
        }
        $actualBytes = @filesize($tmp);
        if ($actualBytes === false || $actualBytes <= 0 || $actualBytes > self::MAX_BYTES) {
            return ['ok' => false, 'error' => 'File is empty or too large (max 8 MB).'];
        }
        $info = @getimagesize($tmp);
        if ($info === false || empty($info[0]) || empty($info[1])) {
            return ['ok' => false, 'error' => 'The file is not a valid image.'];
        }
        // Check decompressed image dimensions before allocating GD memory.
        // This blocks tiny compressed image bombs from exhausting PHP memory.
        $width = (int) $info[0];
        $height = (int) $info[1];
        if ($width > 12000 || $height > 12000 || $width > intdiv(12000000, $height)) {
            return ['ok' => false, 'error' => 'Image dimensions are too large (maximum 12 megapixels).'];
        }

        $src = $this->decode($tmp, $info[2]);
        if ($src === null) {
            return ['ok' => false, 'error' => 'Unsupported image type. Use JPG, PNG, GIF or WEBP.'];
        }

        // GIFs (and some PNGs) decode to a palette image, and imagewebp()
        // refuses those ("Palette image not supported by webp") — every GIF
        // upload used to fail here. Convert to true colour first.
        $src = $this->toTruecolor($src);

        $maxDim = 1200;
        $w = imagesx($src);
        $h = imagesy($src);
        if ($w > $maxDim || $h > $maxDim) {
            $ratio = min($maxDim / $w, $maxDim / $h);
            $nw = max(1, (int) round($w * $ratio));
            $nh = max(1, (int) round($h * $ratio));
            $dst = imagecreatetruecolor($nw, $nh);
            // Keep transparency: without this, a transparent PNG or GIF gets
            // composited onto black when it is resized.
            imagealphablending($dst, false);
            imagesavealpha($dst, true);
            imagefilledrectangle($dst, 0, 0, $nw, $nh, imagecolorallocatealpha($dst, 0, 0, 0, 127));
            imagealphablending($dst, true);
            imagecopyresampled($dst, $src, 0, 0, 0, 0, $nw, $nh, $w, $h);
            // No imagedestroy(): it has been a no-op since PHP 8.0 and is
            // deprecated in 8.5 (its notices would corrupt JSON responses).
            $src = $dst;
        }

        $slug = strtolower(preg_replace('/[^a-z0-9]+/i', '-', $basename));
        $slug = trim($slug, '-') ?: 'image';
        $slug = substr($slug, 0, 60) . '-' . substr(bin2hex(random_bytes(4)), 0, 8);
        $name = $slug . '.webp';

        // Make sure the destination exists and is writable BEFORE converting,
        // so a permission problem says "not writable" instead of the very
        // misleading "WebP conversion failed — is GD built with WebP support?".
        $dir = $this->baseDir . '/' . $folder;
        $dirError = $this->ensureWritableDir($dir, $folder);
        if ($dirError !== null) {
            return ['ok' => false, 'error' => $dirError];
        }

        $outPath = $dir . '/' . $name;
        $ok = imagewebp($src, $outPath, 82);

        clearstatcache(true, $outPath);
        if (!$ok || !is_file($outPath) || filesize($outPath) <= 0) {
            return [
                'ok'    => false,
                'error' => 'Could not write images/' . $folder . '/' . $name
                         . ' — is GD built with WebP support? (Run check.php to confirm.)',
            ];
        }
        @chmod($outPath, 0664);

        return [
            'ok'     => true,
            'path'   => 'images/' . $folder . '/' . $name,
            'folder' => $folder,
            'size'   => filesize($outPath),
        ];
    }

    /**
     * Creates $dir if it does not exist and checks it is writable.
     * Returns an error message for the CMS, or null when all good.
     */
    public function ensureWritableDir(string $dir, string $folder): ?string
    {
        if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
            return 'Could not create images/' . $folder . '/ — is the images/ folder writable? '
                 . '(CHMOD 755; on InfinityFree: FTP → right-click → CHMOD)';
        }
        if (!is_writable($dir)) {
            return 'images/' . $folder . '/ is not writable — CHMOD it to 755 '
                 . '(on InfinityFree: FTP → right-click the folder → CHMOD).';
        }
        // Defence in depth: never write outside the images directory.
        $base = realpath($this->baseDir);
        $real = realpath($dir);
        if ($base !== false && ($real === false || !str_starts_with($real, rtrim($base, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR))) {
            return 'Refusing to write outside the images/ folder.';
        }
        return null;
    }

    /**
     * Convert a palette image (GIF, 8-bit PNG) to true colour.
     * imagewebp() only writes true-colour images, and it preserves alpha, so
     * transparency survives instead of the transparent areas turning black.
     */
    private function toTruecolor(\GdImage $im): \GdImage
    {
        if (imageistruecolor($im)) {
            return $im;
        }
        // imagepalettetotruecolor() turns the GIF's transparent colour index
        // into fully transparent pixels (alpha 127). A plain imagecopy onto a
        // true-colour canvas does NOT — that simply loses the transparency.
        if (!function_exists('imagepalettetotruecolor') || !imagepalettetotruecolor($im)) {
            $w  = imagesx($im);
            $h  = imagesy($im);
            $tc = imagecreatetruecolor($w, $h);
            imagealphablending($tc, false);
            imagesavealpha($tc, true);
            imagecopy($tc, $im, 0, 0, 0, 0, $w, $h);
            $im = $tc;
        }
        imagealphablending($im, true);
        imagesavealpha($im, true);
        return $im;
    }

    /** Decode the source file into a GD image resource based on its type. */
    private function decode(string $file, int $type): ?\GdImage
    {
        return match ($type) {
            IMAGETYPE_JPEG  => @imagecreatefromjpeg($file) ?: null,
            IMAGETYPE_PNG   => @imagecreatefrompng($file) ?: null,
            IMAGETYPE_GIF   => @imagecreatefromgif($file) ?: null,
            IMAGETYPE_WEBP  => @imagecreatefromwebp($file) ?: null,
            default         => null,
        };
    }
}
