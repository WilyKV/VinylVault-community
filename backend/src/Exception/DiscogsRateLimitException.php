<?php

declare(strict_types=1);

namespace App\Exception;

use RuntimeException;

/**
 * Thrown when the per-user Discogs rate limit is exceeded on a cache MISS
 * (i.e. a real outgoing call to the Discogs API would be required).
 *
 * Raised inside DiscogsProxyService's cache callback and caught by
 * DiscogsProxyController to return a 429 response. Since the throw happens
 * inside the cache callback, the cache pool never persists an item for this key.
 */
final class DiscogsRateLimitException extends RuntimeException
{
    public function __construct(private readonly int $retryAfterSeconds)
    {
        parent::__construct('Too many Discogs API requests. Please slow down.');
    }

    public function getRetryAfterSeconds(): int
    {
        return $this->retryAfterSeconds;
    }
}
