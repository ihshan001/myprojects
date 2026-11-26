<?php
/**
 * Convert all JPG/JPEG/PNG/GIF files in the project to WebP using ImageUploader / GD
 * and remove the original non-WebP image files.
 */
require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/upload.php';

$uploader = new ImageUploader();

$targetDirs = [
    __DIR__ . '/../images',
    __DIR__ . '/../perfume'
];

$countConverted = 0;
$countDeleted = 0;

foreach ($targetDirs as $rootDir) {
    if (!is_dir($rootDir)) continue;

    $iterator = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($rootDir, RecursiveDirectoryIterator::SKIP_DOTS)
    );

    foreach ($iterator as $file) {
        $ext = strtolower($file->getExtension());
        if (in_array($ext, ['jpg', 'jpeg', 'png', 'gif'])) {
            $filePath = $file->getPathname();
            $dirName = $file->getPath();
            $fileNameWithoutExt = pathinfo($filePath, PATHINFO_FILENAME);
            $webpPath = $dirName . '/' . $fileNameWithoutExt . '.webp';

            echo "Processing: " . $file->getFilename() . "\n";

            // If WebP version doesn't exist, create it
            if (!file_exists($webpPath)) {
                $img = null;
                if ($ext === 'jpg' || $ext === 'jpeg') {
                    $img = @imagecreatefromjpeg($filePath);
                } elseif ($ext === 'png') {
                    $img = @imagecreatefrompng($filePath);
                } elseif ($ext === 'gif') {
                    $img = @imagecreatefromgif($filePath);
                }

                if ($img) {
                    // Preserve transparency for PNG/GIF
                    if (imageistruecolor($img) === false) {
                        if (function_exists('imagepalettetotruecolor')) {
                            imagepalettetotruecolor($img);
                        }
                    }
                    imagealphablending($img, true);
                    imagesavealpha($img, true);
                    imagewebp($img, $webpPath, 82);
                    imagedestroy($img);
                    echo " -> Created: " . basename($webpPath) . "\n";
                    $countConverted++;
                } else {
                    echo " -> Failed to decode: " . $file->getFilename() . "\n";
                }
            } else {
                echo " -> WebP already exists: " . basename($webpPath) . "\n";
            }

            // Delete original file as requested
            if (unlink($filePath)) {
                echo " -> Deleted original: " . $file->getFilename() . "\n";
                $countDeleted++;
            } else {
                echo " -> Failed to delete original: " . $file->getFilename() . "\n";
            }
        }
    }
}

echo "\n=========================================\n";
echo "WebP conversion and cleanup complete!\n";
echo "Total WebP images generated: $countConverted\n";
echo "Total original JPG/PNG files deleted: $countDeleted\n";
echo "=========================================\n";
