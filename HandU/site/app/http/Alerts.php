<?php
/**
 * Telling the office about a booking.
 *
 * The booking is written to the database first, by the controller, and stays
 * there whether or not an alert leaves. This class is the second step: it writes
 * one row per channel into the `alerts` table — a record of what the site owes
 * somebody — and then makes one immediate attempt at each. Anything that fails
 * stays `queued` with the reason, so a cron can retry it and the office can see
 * on the dashboard that an alert did not go out.
 *
 * Why a queue and not a single mail() call: on a shared host an SMS gateway
 * times out, an SMTP server rejects a sender, a phone number is mistyped. None
 * of those should cost the office a booking, and none of them should fail
 * silently. The queue makes both true.
 *
 * Channels, in the order they are tried:
 *   sms       a text message to the number in Settings → Alerts (works on any
 *             phone, no app to install)
 *   whatsapp  the WhatsApp Cloud API, to the office number or group
 *   email     the existing mail() path, as a backstop
 *
 * A channel with no destination set is recorded as `skipped`, not `failed`:
 * nothing is wrong, it simply has not been configured yet.
 */

declare(strict_types=1);

namespace App\Http;

final class Alerts
{
    /** How many characters of an alert body are kept. The column is 1000. */
    private const BODY_LIMIT = 900;

    /**
     * Queue and attempt the alerts for one enquiry.
     *
     * Called from the booking and message controllers after the row exists.
     */
    public static function newEnquiry(int $enquiryId): void
    {
        $enquiry = \App\Data\Enquiries::find($enquiryId);
        if (!$enquiry) {
            return;
        }

        $body = self::body($enquiry);

        $channels = [
            'sms' => (string)setting('notify_sms_to', ''),
            'whatsapp' => (string)setting('notify_whatsapp_to', ''),
            'email' => (string)setting('notify_email', setting('email', '')),
        ];

        foreach ($channels as $channel => $target) {
            $status = $target === '' ? 'skipped' : 'queued';
            q(
                'INSERT INTO alerts (enquiry_id, channel, target, body, status, created_at) VALUES (?,?,?,?,?,?)',
                [$enquiryId, $channel, substr($target, 0, 120), substr($body, 0, self::BODY_LIMIT), $status, now()]
            );
            $alertId = (int)db()->lastInsertId();

            if ($status === 'skipped') {
                continue;
            }
            // The text message is attempted now, inside the request, because it
            // is the channel that must arrive on a phone within seconds.
            // WhatsApp is left queued for the worker: a slow API must never hold
            // the customer's page open.
            if ($channel === 'sms') {
                self::sendSms($alertId);
            }
            if ($channel === 'email') {
                $went = self::email($enquiry, $body);
                self::mark($alertId, $went ? 'sent' : 'failed',
                    $went ? '' : 'The mail server did not accept the message.');
            }
        }
    }

    /**
     * The words of an alert. Short, because the first thing anybody reads is a
     * notification preview on a phone.
     */
    public static function body(array $enquiry): string
    {
        $isBooking = ($enquiry['kind'] ?? '') === 'booking';
        $lines = [];
        $lines[] = $isBooking ? 'NEW BOOKING REQUEST (pending)' : 'New message';
        $lines[] = $enquiry['reference'] ?? '';
        $name = trim((string)($enquiry['name'] ?? ''));
        if ($name !== '') {
            $lines[] = $name . (($enquiry['phone'] ?? '') !== '' ? ' · ' . $enquiry['phone'] : '');
        }
        if (!empty($enquiry['package_name'])) {
            $lines[] = $enquiry['package_name'];
        }
        if (!empty($enquiry['depart_date'])) {
            $lines[] = 'Departs ' . $enquiry['depart_date'];
        }
        if (!empty($enquiry['party_json'])) {
            $party = json_decode((string)$enquiry['party_json'], true);
            if (is_array($party)) {
                $bits = [];
                foreach (['adults' => 'ad', 'children' => 'ch', 'infants' => 'inf'] as $key => $short) {
                    if (!empty($party[$key])) {
                        $bits[] = (int)$party[$key] . $short;
                    }
                }
                if ($bits) {
                    $lines[] = implode(' ', $bits);
                }
            }
        }
        if (!empty($enquiry['total_lkr'])) {
            $lines[] = 'LKR ' . number_format((int)$enquiry['total_lkr']);
        }
        $lines[] = 'Call them back to confirm.';
        return implode("\n", array_values(array_filter($lines, static fn ($l) => $l !== '')));
    }

    /**
     * Send one queued alert by text message.
     *
     * The gateway is chosen by settings. Only providers that take a simple
     * HTTPS POST are here, because that is all a shared PHP host reliably does.
     * Returns true when a gateway accepted the message.
     */
    public static function sendSms(int $alertId): bool
    {
        $alert = row('SELECT * FROM alerts WHERE id = ?', [$alertId]);
        if (!$alert || $alert['status'] === 'sent') {
            return (bool)($alert['status'] ?? false);
        }

        $gateway = strtolower(trim((string)setting('sms_gateway', 'none')));
        $key = (string)setting('sms_api_key', '');
        $sender = (string)setting('sms_sender', '');
        $to = self::e164((string)$alert['target']);
        $text = (string)$alert['body'];

        if ($to === '') {
            return self::mark($alertId, 'failed', 'That mobile number does not look right.');
        }

        if ($gateway === 'none' || $gateway === '' || $key === '') {
            // Nothing configured: the queue row is the record, and the office
            // still gets the email. Say so instead of pretending it was sent.
            return self::mark($alertId, 'queued', 'No text-message provider is set up yet.');
        }

        [$url, $payload] = match ($gateway) {
            // Local Sri Lankan gateways are usually a plain GET/POST with the
            // number, the sender and the key. The exact field names differ, so
            // the URL template is kept in code and the key in settings.
            'dialog' => [
                'https://richcommunication.dialog.lk/api/sms/send',
                ['msisdn' => [$to], 'message' => $text, 'sourceAddress' => $sender, 'transactionId' => (string)$alertId],
            ],
            'twilio' => [
                'https://api.twilio.com/2010-04-01/Accounts/' . rawurlencode($key) . '/Messages.json',
                ['To' => $to, 'From' => $sender, 'Body' => $text],
            ],
            default => ['', []],
        };

        if ($url === '') {
            return self::mark($alertId, 'queued', 'Unknown text-message provider: ' . $gateway);
        }

        $sent = self::post($url, $payload, $gateway === 'dialog' ? ['Authorization: Bearer ' . $key] : ['Authorization: Basic ' . base64_encode($key . ':')]);
        return $sent
            ? self::mark($alertId, 'sent')
            : self::mark($alertId, 'failed', 'The text-message provider did not answer.');
    }

    /** Record what happened to one alert. */
    private static function mark(int $alertId, string $status, string $error = ''): bool
    {
        q(
            'UPDATE alerts SET status = ?, attempts = attempts + 1, error = ?, sent_at = ? WHERE id = ?',
            [$status, substr($error, 0, 300), $status === 'sent' ? now() : null, $alertId]
        );
        return $status === 'sent';
    }

    /**
     * A minimal HTTPS POST.
     *
     * Deliberately small: no curl dependency (shared hosts disable it), no
     * stream context tricks, and a short timeout so a dead provider cannot hold
     * the customer's page. Any 2xx is success.
     */
    private static function post(string $url, array $payload, array $headers = []): bool
    {
        $body = http_build_query($payload);
        $context = stream_context_create([
            'http' => [
                'method' => 'POST',
                'header' => implode("\r\n", array_merge(['Content-Type: application/x-www-form-urlencoded'], $headers)),
                'content' => $body,
                'timeout' => 6,
                'ignore_errors' => true,
            ],
        ]);
        $result = @file_get_contents($url, false, $context);
        if ($result === false) {
            return false;
        }
        $status = 0;
        foreach ($http_response_header ?? [] as $line) {
            if (preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $m)) {
                $status = (int)$m[1];
            }
        }
        return $status >= 200 && $status < 300;
    }

    /** Digits and a leading +, from anything a person might type. */
    public static function e164(string $number): string
    {
        $digits = preg_replace('/[^0-9+]/', '', $number) ?? '';
        if ($digits === '') {
            return '';
        }
        if (str_starts_with($digits, '00')) {
            $digits = '+' . substr($digits, 2);
        } elseif (!str_starts_with($digits, '+')) {
            // A local Sri Lankan number: 0771234567 → +94771234567.
            if (str_starts_with($digits, '0')) {
                $digits = '+94' . substr($digits, 1);
            } else {
                $digits = '+' . $digits;
            }
        }
        return strlen($digits) >= 8 ? $digits : '';
    }

    /** The email, kept as a courtesy backstop. True when the host accepted it. */
    private static function email(array $enquiry, string $body): bool
    {
        $to = (string)setting('notify_email', setting('email', ''));
        if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
            return false;
        }
        $isBooking = ($enquiry['kind'] ?? '') === 'booking';
        $subject = $isBooking
            ? sprintf('[%s] PENDING booking request — %s', setting('company_name', 'Site'), $enquiry['reference'])
            : sprintf('[%s] New message — %s', setting('company_name', 'Site'), $enquiry['reference']);
        return (bool)@mail(
            $to,
            $subject,
            $body . "\n\nOpen the admin to respond: " . url('admin/enquiries'),
            'From: ' . setting('email', 'noreply@localhost')
        );
    }

    /** What the queue looks like, for the dashboard. */
    public static function summary(): array
    {
        return [
            'queued' => (int)scalar('SELECT COUNT(*) FROM alerts WHERE status = ?', ['queued'], 0),
            'failed' => (int)scalar('SELECT COUNT(*) FROM alerts WHERE status = ?', ['failed'], 0),
            'sent' => (int)scalar('SELECT COUNT(*) FROM alerts WHERE status = ?', ['sent'], 0),
        ];
    }

    /**
     * Retry everything still owed, each row by its own channel.
     *
     * A queued email must never be retried as a text message — the row records
     * the channel precisely so this can be dispatch, not guesswork.
     */
    public static function retryQueued(int $limit = 20): int
    {
        $rows = rows(
            'SELECT id, channel, enquiry_id FROM alerts WHERE status IN (?, ?) ORDER BY id LIMIT ' . max(1, $limit),
            ['queued', 'failed']
        );
        $sent = 0;
        foreach ($rows as $row) {
            $did = match ($row['channel']) {
                'sms' => self::sendSms((int)$row['id']),
                'email' => self::retryEmail((int)$row['id']),
                // WhatsApp is sent by the worker that owns the Meta token; the
                // row stays queued until that exists rather than pretending.
                default => false,
            };
            if ($did) {
                $sent++;
            }
        }
        return $sent;
    }

    /** Retry one queued email from its recorded enquiry. */
    private static function retryEmail(int $alertId): bool
    {
        $alert = row('SELECT * FROM alerts WHERE id = ?', [$alertId]);
        if (!$alert || (int)$alert['enquiry_id'] === 0) {
            return false;
        }
        $enquiry = \App\Data\Enquiries::find((int)$alert['enquiry_id']);
        if (!$enquiry) {
            return false;
        }
        $went = self::email($enquiry, (string)$alert['body']);
        return self::mark($alertId, $went ? 'sent' : 'failed', $went ? '' : 'The mail server did not accept the message.');
    }
}
