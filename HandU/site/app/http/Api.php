<?php
/**
 * JSON endpoints.
 *
 * Small and deliberately read-only for now: the forms post normally so they
 * work without JavaScript at all. These exist for future clients and for the
 * showroom demo.
 */

declare(strict_types=1);

namespace App\Http;

use App\Data\Packages;
use App\Support\Money;

final class Api
{
    public function handle(string $path, string $method): void
    {
        header('Access-Control-Allow-Origin: *');
        header('Access-Control-Allow-Headers: Content-Type');
        if ($method === 'OPTIONS') {
            http_response_code(204);
            return;
        }

        match ($path) {
            'packages'    => $this->packages(),
            'departures'  => $this->departures(),
            'health'      => json_response(['ok' => true, 'time' => now()]),
            default       => json_response(['error' => 'Unknown endpoint'], 404),
        };
    }

    private function packages(): void
    {
        $type = $_GET['type'] ?? '';
        $list = in_array($type, ['Umrah', 'Hajj'], true)
            ? Packages::byType($type)
            : Packages::all();

        $out = array_map(fn(array $p) => [
            'id' => (int)$p['id'],
            'slug' => $p['slug'],
            'name' => $p['name'],
            'type' => $p['trip_type'],
            'days' => (int)$p['days'],
            'stars' => (int)$p['stars'],
            'price_sar' => (int)$p['price_sar'],
            'price_lkr' => Money::lkr((int)$p['price_sar']),
            'price_label' => Money::sarAsLkr((int)$p['price_sar']),
            'description' => $p['description'],
            'url' => url('package/' . $p['slug']),
            'departures' => array_map(fn(array $d) => [
                'id' => (int)$d['id'],
                'date' => $d['depart_date'],
                'seats_left' => (int)$d['seats_left'],
                'group_size' => (int)$d['group_size'],
            ], Packages::departures((int)$p['id'])),
        ], $list);

        json_response(['packages' => $out, 'rate' => Money::rate(), 'count' => count($out)]);
    }

    private function departures(): void
    {
        $rows = Packages::allUpcoming(50);
        json_response(['departures' => array_map(fn(array $d) => [
            'id' => (int)$d['id'],
            'package' => $d['name'],
            'slug' => $d['slug'],
            'date' => $d['depart_date'],
            'seats_left' => (int)$d['seats_left'],
            'group_size' => (int)$d['group_size'],
            'price_lkr' => Money::lkr((int)$d['price_sar']),
        ], $rows)]);
    }
}
