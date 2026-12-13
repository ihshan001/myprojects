<?php
/**
 * Pricing.
 *
 * Prices are stored in SAR and converted for display. The rate is a setting, so
 * the office can change it without a deploy. Never store a rendered LKR figure:
 * the rate moves.
 *
 * This file is the parity target for the old JavaScript (src/catalog.js
 * priceOf/quote). Tests assert the two agree.
 */

declare(strict_types=1);

namespace App\Support;

final class Money
{
    public static function rate(): float
    {
        return Settings::float('rate_lkr', 92.0);
    }

    /** SAR -> LKR, rounded the way the site displays it. */
    public static function lkr(int $sar): int
    {
        return (int)round($sar * self::rate());
    }

    /** "LKR 459,908" */
    public static function format(int $lkr): string
    {
        return 'LKR ' . number_format($lkr, 0, '.', ',');
    }

    /** Convenience: SAR in, formatted LKR out. */
    public static function sarAsLkr(int $sar): string
    {
        return self::format(self::lkr($sar));
    }

    /** "SAR 4,999" — the supplier reference price. */
    public static function sar(int $sar): string
    {
        return 'SAR ' . number_format($sar, 0, '.', ',');
    }

    /**
     * Quote a party against a package price and a tier.
     *
     * Mirrors the old JS quote() exactly:
     *   price = base + tier extra
     *   rate  = round(price * factor)
     *   total = sum(rate * count)
     *
     * @param array $party ['adults' => 2, 'children' => 1, 'infants' => 0]
     * @param int   $baseSar package price in SAR
     * @param int   $tierExtraSar extra added by the chosen tier
     * @param array $ageGroups rows from the age_groups table
     */
    public static function quote(array $party, int $baseSar, int $tierExtraSar, array $ageGroups): array
    {
        $price = $baseSar + $tierExtraSar;
        $lines = [];
        $total = 0;

        foreach ($ageGroups as $group) {
            $count = (int)($party[$group['id']] ?? 0);
            if ($count <= 0) {
                continue;
            }
            $rate = (int)round($price * (float)$group['price_factor']);
            $amount = $rate * $count;
            $total += $amount;
            $lines[] = [
                'id'     => $group['id'],
                'label'  => $group['label'],
                'count'  => $count,
                'rate'   => $rate,
                'amount' => $amount,
            ];
        }

        return ['lines' => $lines, 'total' => $total];
    }

    public static function partySize(array $party): int
    {
        return (int)($party['adults'] ?? 0)
            + (int)($party['children'] ?? 0)
            + (int)($party['infants'] ?? 0);
    }
}
