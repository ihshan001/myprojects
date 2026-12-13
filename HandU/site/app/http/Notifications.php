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
    public static function newEnquiry(int $enquiryId): void
    {
        $enquiry = \App\Data\Enquiries::find($enquiryId);
        if (!$enquiry) {
            return;
        }
        $to = setting('notify_email', setting('email', ''));
        if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
            return;
        }

        $subject = sprintf('[%s] New %s — %s', setting('company_name', 'Site'), $enquiry['kind'], $enquiry['reference']);
        $body = implode("\n", [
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
