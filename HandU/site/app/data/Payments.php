<?php
/**
 * Money received against a booking.
 *
 * The office takes a deposit when somebody books and the balance before the
 * flight, so "has this person paid?" has no single answer and a yes/no column
 * would be wrong within a week. Each payment is a row: the total received is
 * their sum, and the balance owed is the booking total minus that sum.
 *
 * Nothing here changes the booking itself. Recording money must never alter
 * what the customer asked for, so this table is the only thing written.
 */

declare(strict_types=1);

namespace App\Data;

final class Payments
{
    /** How the office actually gets paid here: cash at the desk, a bank slip, a card. */
    public const METHODS = [
        'cash' => 'Cash',
        'bank' => 'Bank transfer',
        'card' => 'Card',
        'other' => 'Other',
    ];

    /** Every receipt for one booking, newest first. */
    public static function forEnquiry(int $enquiryId): array
    {
        return rows(
            'SELECT * FROM payments WHERE enquiry_id = ? ORDER BY received_on DESC, id DESC',
            [$enquiryId]
        );
    }

    /** The number that matters on the booking screen and on the receipt. */
    public static function totalFor(int $enquiryId): int
    {
        return (int) scalar(
            'SELECT COALESCE(SUM(amount_lkr), 0) FROM payments WHERE enquiry_id = ?',
            [$enquiryId],
            0
        );
    }

    /**
     * Record one receipt.
     *
     * Returns an error message, or null when the money was recorded. Refusing
     * silently would be worse than a plain sentence: an amount typed with a
     * comma in it is the common mistake.
     */
    public static function record(int $enquiryId, array $input, int $userId): ?string
    {
        $raw = preg_replace('/[^0-9.]/', '', (string) ($input['amount'] ?? '')) ?? '';
        $amount = (int) round((float) $raw);

        if ($amount <= 0) {
            return 'Enter how much was received, in rupees.';
        }

        $method = (string) ($input['method'] ?? 'cash');
        if (!isset(self::METHODS[$method])) {
            $method = 'other';
        }

        $receivedOn = trim((string) ($input['received_on'] ?? ''));
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $receivedOn) || $receivedOn > gmdate('Y-m-d')) {
            // A receipt dated in the future is a typo, and it would make the
            // balance look settled before it was.
            $receivedOn = gmdate('Y-m-d');
        }

        q(
            'INSERT INTO payments (enquiry_id, amount_lkr, method, reference, note, received_on, recorded_by, created_at)
             VALUES (?,?,?,?,?,?,?,?)',
            [
                $enquiryId,
                $amount,
                $method,
                substr(trim((string) ($input['reference'] ?? '')), 0, 60),
                substr(trim((string) ($input['note'] ?? '')), 0, 200),
                $receivedOn,
                $userId,
                now(),
            ]
        );

        return null;
    }

    /** A mistake is removed from the ledger, and the removal is in the audit log. */
    public static function delete(int $paymentId, int $enquiryId): void
    {
        q('DELETE FROM payments WHERE id = ? AND enquiry_id = ?', [$paymentId, $enquiryId]);
    }

    public static function find(int $paymentId, int $enquiryId): ?array
    {
        return row('SELECT * FROM payments WHERE id = ? AND enquiry_id = ?', [$paymentId, $enquiryId]);
    }
}
