<?php
/**
 * New-enquiry notices.
 *
 * mail() silently fails on most shared hosts, so it is treated as a courtesy,
 * never as the record: the enquiry is always in the admin first. If SMTP is
 * configured later, only this file changes.
 */

declare(strict_types=1);

namespace App\Http;

final class Notifications
{
    /**
     * Kept as the name the controllers call. Everything now goes through
     * Alerts: the enquiry is stored first, then queued per channel so a failed
     * gateway cannot take a booking down with it.
     */
    public static function newEnquiry(int $enquiryId): void
    {
        if (class_exists(\App\Http\Alerts::class)) {
            \App\Http\Alerts::newEnquiry($enquiryId);
            return;
        }
        self::legacyEmail($enquiryId);
    }

    private static function legacyEmail(int $enquiryId): void
    {
        $enquiry = \App\Data\Enquiries::find($enquiryId);
        if (!$enquiry) {
            return;
        }
        $to = setting('notify_email', setting('email', ''));
        if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
            return;
        }

        $isBooking = ($enquiry['kind'] ?? '') === 'booking';
        $subject = $isBooking
            ? sprintf('[%s] PENDING booking request — %s', setting('company_name', 'Site'), $enquiry['reference'])
            : sprintf('[%s] New message — %s', setting('company_name', 'Site'), $enquiry['reference']);
        $body = implode("\n", [
            'Status: PENDING — not confirmed. The customer has been told the office will get back to them.',
            'Reference: ' . $enquiry['reference'],
            'Type: ' . $enquiry['kind'],
            'Name: ' . $enquiry['name'],
            'Phone: ' . $enquiry['phone'],
            'Email: ' . $enquiry['email'],
            $enquiry['package_name'] ? 'Package: ' . $enquiry['package_name'] : '',
            $enquiry['depart_date'] ? 'Departure: ' . $enquiry['depart_date'] : '',
            $enquiry['party_json'] ? 'Party: ' . $enquiry['party_json'] : '',
            $enquiry['total_lkr'] ? 'Total: LKR ' . number_format((int)$enquiry['total_lkr']) : '',
            '',
            'Notes:',
            $enquiry['notes'],
            '',
            'Open the admin to respond.',
        ]);

        // Suppressed: a failed email must never break a booking that succeeded.
        @mail($to, $subject, $body, 'From: ' . setting('email', 'noreply@localhost'));
    }
}
