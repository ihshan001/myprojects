<?php
/**
 * Ends a request without killing an embedded PHP process.
 *
 * `exit` in Apache is free: the request is over and the process goes back to
 * the pool. Under an embedded SAPI (php-wasm, which the showroom uses) the same
 * `exit` tears down the interpreter, so nothing after it works. Redirects and
 * JSON replies therefore throw this instead; the front controller catches it at
 * the top and returns normally.
 */

declare(strict_types=1);

namespace App\Support;

final class ResponseEnd extends \RuntimeException
{
}
