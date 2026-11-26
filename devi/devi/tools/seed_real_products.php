<?php
/**
 * Script to process client images, convert to WebP, and insert real products into database.
 */
require_once __DIR__ . '/../includes/bootstrap.php';

$clientDir = __DIR__ . '/../images/client';
$prodDir = __DIR__ . '/../images/products';

if (!is_dir($prodDir)) {
    mkdir($prodDir, 0775, true);
}

$items = [
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.48 AM.jpeg',
        'slug' => 'bangle-001',
        'name' => 'Gold Filigree Screw Kada',
        'category' => 'bangles',
        'price' => 4850.00,
        'badge' => 'Bestseller',
        'featured' => 1,
        'description' => 'Exquisitely crafted 22kt gold-plated Kada featuring traditional South Indian filigree work and a secure screw opening for effortless daily or celebratory elegance.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.48 AM (1).jpeg',
        'slug' => 'pendant-001',
        'name' => 'CZ Feather Arc Gold Pendant',
        'category' => 'necklaces',
        'price' => 3450.00,
        'badge' => 'New',
        'featured' => 1,
        'description' => 'A graceful sweeping feather motif encrusted with brilliant cubic zirconia stones on a polished 22kt gold-plated setting.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.49 AM.jpeg',
        'slug' => 'pendant-002',
        'name' => 'Spiral Sunburst CZ Gold Pendant',
        'category' => 'necklaces',
        'price' => 3100.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Intricate spiral circular pendant set with micro-pave CZ crystals, giving a radiant sparkle reminiscent of South Indian sunburst design.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.49 AM (1).jpeg',
        'slug' => 'pendant-003',
        'name' => 'Floral CZ Petal Cluster Pendant',
        'category' => 'necklaces',
        'price' => 2950.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'A delicate flower-shaped pendant crafted with openwork petals surrounding a cluster of shimmering stones.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.49 AM (2).jpeg',
        'slug' => 'pendant-004',
        'name' => 'CZ Celestial Star Gold Pendant',
        'category' => 'necklaces',
        'price' => 2850.00,
        'badge' => 'Popular',
        'featured' => 1,
        'description' => 'Modern celestial star motif with dual-layered CZ outlines, offering a youthful yet opulent accent for everyday chains.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.50 AM.jpeg',
        'slug' => 'pendant-005',
        'name' => 'Antique Paisley Medallion Pendant',
        'category' => 'necklaces',
        'price' => 3950.00,
        'badge' => 'Heritage',
        'featured' => 1,
        'description' => 'Traditional South Indian mango/paisley motif enclosed in a finely textured circular medallion with hanging gold bead droplets.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.50 AM (1).jpeg',
        'slug' => 'pendant-006',
        'name' => 'Filigree Flower Tassel Gold Pendant',
        'category' => 'necklaces',
        'price' => 3750.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Handcrafted floral filigree disc featuring flowing multi-strand gold bead tassels for a fluid, dynamic royal look.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.50 AM (2).jpeg',
        'slug' => 'pendant-007',
        'name' => 'CZ Floral Wing Gold Pendant',
        'category' => 'necklaces',
        'price' => 3250.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Artistic wing-shaped pendant adorned with teardrop CZ petals and delicate openwork filigree.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.51 AM.jpeg',
        'slug' => 'pendant-008',
        'name' => 'Filigree Sunflower Disc Gold Pendant',
        'category' => 'necklaces',
        'price' => 3450.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'A stunning circular disc with woven filigree petals radiating from a central opening.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.51 AM (1).jpeg',
        'slug' => 'chain-001',
        'name' => 'Fine Gold Spiga Wheat Chain',
        'category' => 'chains',
        'price' => 2750.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Smoothly woven 22kt gold-plated wheat chain designed for maximum durability and everyday comfort.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.51 AM(1).jpeg',
        'slug' => 'chain-002',
        'name' => 'Oval Link Textured Gold Chain',
        'category' => 'chains',
        'price' => 3150.00,
        'badge' => 'Essential',
        'featured' => 1,
        'description' => 'Classic oval links enhanced with micro-etched textures that reflect light from every angle.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.52 AM.jpeg',
        'slug' => 'chain-003',
        'name' => 'Classic Oval Link Gold Chain',
        'category' => 'chains',
        'price' => 3100.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Timeless open oval link design, lightweight yet sturdy, suitable for both pendants and standalone wear.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.52 AM (1).jpeg',
        'slug' => 'chain-004',
        'name' => 'Gold Tulip Bar Link Chain',
        'category' => 'chains',
        'price' => 3250.00,
        'badge' => 'New',
        'featured' => 1,
        'description' => 'Elongated bar links connected by polished loops, creating a modern, streamlined profile.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.52 AM (2).jpeg',
        'slug' => 'chain-005',
        'name' => 'Twisted Wave Link Gold Chain',
        'category' => 'chains',
        'price' => 2950.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Subtly twisted gold links forming a rhythmic wave pattern with rich 22kt gold luster.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.53 AM.jpeg',
        'slug' => 'chain-006',
        'name' => 'Geometric Twist Link Gold Chain',
        'category' => 'chains',
        'price' => 3200.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Chiseled angular link chain providing a bold, contemporary look for heavy pendants.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.53 AM (1).jpeg',
        'slug' => 'pendant-009',
        'name' => 'Ornate CZ Openwork Blossom Pendant',
        'category' => 'necklaces',
        'price' => 3600.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Layered flower design featuring outer filigree loops and a brilliant CZ stone center.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.53 AM(1).jpeg',
        'slug' => 'chain-007',
        'name' => 'Diamond-Cut Twisted Rope Chain',
        'category' => 'chains',
        'price' => 3350.00,
        'badge' => 'Bestseller',
        'featured' => 1,
        'description' => 'High-shine diamond-cut rope chain handcrafted to deliver unmatched sparkle and elegance.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.54 AM.jpeg',
        'slug' => 'pendant-010',
        'name' => 'Filigree Open Lattice Teardrop Pendant',
        'category' => 'necklaces',
        'price' => 3500.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Elegant teardrop silhouette filled with intricate honeycomb openwork and polished gold accents.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.54 AM (1).jpeg',
        'slug' => 'pendant-011',
        'name' => 'CZ Petal Layered Gold Pendant',
        'category' => 'necklaces',
        'price' => 3300.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Tiered petal pendant featuring micro-set cubic zirconia for a sparkling multi-dimensional finish.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.54 AM (2).jpeg',
        'slug' => 'pendant-012',
        'name' => 'Hexagonal Temple Filigree Pendant',
        'category' => 'necklaces',
        'price' => 3800.00,
        'badge' => 'Exclusive',
        'featured' => 1,
        'description' => 'Royal hexagonal frame enclosing concentric filigree borders and a central floral rosette.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.55 AM.jpeg',
        'slug' => 'pendant-013',
        'name' => 'Drop Mesh CZ Accent Gold Pendant',
        'category' => 'necklaces',
        'price' => 2900.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Sleek oval drop pendant combining perforated mesh texture with brilliant CZ highlights.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.55 AM (1).jpeg',
        'slug' => 'pendant-014',
        'name' => 'Diamond Leaf CZ Gold Pendant',
        'category' => 'necklaces',
        'price' => 3150.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Refined leaf frame enclosing a cluster of prong-set CZ crystals.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.55 AM (2).jpeg',
        'slug' => 'pendant-015',
        'name' => 'Modern Geometric CZ Gold Pendant',
        'category' => 'necklaces',
        'price' => 3050.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Contemporary geometric lines accented with sparkling stones, ideal for modern office and evening wear.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.56 AM.jpeg',
        'slug' => 'pendant-016',
        'name' => 'Intricate Filigree Mandala Pendant',
        'category' => 'necklaces',
        'price' => 3900.00,
        'badge' => 'New',
        'featured' => 1,
        'description' => 'Captivating round mandala pendant boasting artisanal gold wirework and temple craftsmanship.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.56 AM (1).jpeg',
        'slug' => 'pendant-017',
        'name' => 'Curved Feather CZ Gold Pendant',
        'category' => 'necklaces',
        'price' => 3400.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Dynamic curved feather silhouette inlaid with sparkling stones along the spine.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.57 AM.jpeg',
        'slug' => 'pendant-018',
        'name' => 'Royal Lattice Gold Disc Pendant',
        'category' => 'necklaces',
        'price' => 3650.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Lattice engraved disc medallion inspired by royal South Indian palace architecture.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.57 AM (1).jpeg',
        'slug' => 'pendant-019',
        'name' => 'Classic Diamond Cluster Pendant',
        'category' => 'necklaces',
        'price' => 2950.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Concentrated cluster of brilliant cubic zirconia stones in a solid 22kt gold plated casing.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.57 AM(1).jpeg',
        'slug' => 'pendant-020',
        'name' => 'Elegance Wave CZ Gold Pendant',
        'category' => 'necklaces',
        'price' => 3100.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Sinuous wave motif with embedded stones, adding subtle movement and brilliance.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.58 AM.jpeg',
        'slug' => 'pendant-021',
        'name' => 'Solitaire Sparkle CZ Gold Pendant',
        'category' => 'necklaces',
        'price' => 2750.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Minimalist single CZ stone pendant set in an ornate carved gold bail.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.58 AM (1).jpeg',
        'slug' => 'pendant-022',
        'name' => 'Traditional South Indian Motif Pendant',
        'category' => 'necklaces',
        'price' => 3550.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Heritage South Indian temple carving featuring rich textures and classical proportions.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.58 AM (2).jpeg',
        'slug' => 'pendant-023',
        'name' => 'CZ Teardrop Halo Gold Pendant',
        'category' => 'necklaces',
        'price' => 3200.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Classic teardrop silhouette surrounded by a dazzling halo of pave-set CZ stones.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.59 AM.jpeg',
        'slug' => 'pendant-024',
        'name' => 'Heritage Temple Medallion Pendant',
        'category' => 'necklaces',
        'price' => 3850.00,
        'badge' => 'Heritage',
        'featured' => 1,
        'description' => 'Heavy gold medallion celebrating antique temple jewelry aesthetics with fine beaded edge work.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.10.59 AM (1).jpeg',
        'slug' => 'pendant-025',
        'name' => 'CZ Bloom Starburst Gold Pendant',
        'category' => 'necklaces',
        'price' => 3300.00,
        'badge' => '',
        'featured' => 0,
        'description' => 'Radiant starburst floral pattern filled with high-clarity cubic zirconia stones.'
    ],
    [
        'file' => 'WhatsApp Image 2026-09-12 at 10.11.00 AM.jpeg',
        'slug' => 'pendant-026',
        'name' => 'Signature Crown CZ Gold Pendant',
        'category' => 'necklaces',
        'price' => 3600.00,
        'badge' => 'New',
        'featured' => 1,
        'description' => 'Regal crown-inspired design adorned with micro-set stones, crafted for high-impact presence.'
    ],
];

$db = db();

// Get categories map
$catSt = $db->query('SELECT id, slug FROM categories');
$cats = [];
foreach ($catSt->fetchAll() as $c) {
    $cats[$c['slug']] = $c['id'];
}

echo "Converting images to WebP...\n";

foreach ($items as $index => $item) {
    $srcPath = $clientDir . '/' . $item['file'];
    $outName = $item['slug'] . '.webp';
    $destPath = $prodDir . '/' . $outName;

    if (file_exists($srcPath)) {
        $img = @imagecreatefromjpeg($srcPath);
        if ($img !== false) {
            imagewebp($img, $destPath, 85);
            imagedestroy($img);
            echo "Converted {$item['file']} -> {$outName}\n";
        } else {
            // fallback copy if imagecreatefromjpeg fails
            copy($srcPath, $destPath);
            echo "Copied {$item['file']} -> {$destPath}\n";
        }
    } else {
        echo "Source file not found: {$srcPath}\n";
    }

    $catId = $cats[$item['category']] ?? $cats['necklaces'];
    $relImg = 'images/products/' . $outName;

    // Check if product with slug exists
    $check = $db->prepare('SELECT id FROM products WHERE slug = ?');
    $check->execute([$item['slug']]);
    $existing = $check->fetchColumn();

    if ($existing) {
        $stmt = $db->prepare('UPDATE products SET name=?, category_id=?, price=?, image=?, badge=?, description=?, featured=?, is_active=1, sort_order=? WHERE slug=?');
        $stmt->execute([
            $item['name'],
            $catId,
            $item['price'],
            $relImg,
            $item['badge'],
            $item['description'],
            $item['featured'],
            $index + 1,
            $item['slug']
        ]);
    } else {
        $stmt = $db->prepare('INSERT INTO products (slug, name, category_id, price, image, badge, description, featured, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)');
        $stmt->execute([
            $item['slug'],
            $item['name'],
            $catId,
            $item['price'],
            $relImg,
            $item['badge'],
            $item['description'],
            $item['featured'],
            $index + 1
        ]);
    }
}

// Clear cache
$cache = new Cache();
$cache->delete();

echo "\nDone! Total items processed: " . count($items) . "\n";
