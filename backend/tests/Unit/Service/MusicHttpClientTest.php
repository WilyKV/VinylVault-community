<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Service\MusicHttpClient;
use PHPUnit\Framework\TestCase;

final class MusicHttpClientTest extends TestCase
{
    public function testRetryAfterRespectsSecondsAndHandlesInvalidValues(): void
    {
        self::assertSame(37, MusicHttpClient::retryDelay('37'));
        self::assertSame(60, MusicHttpClient::retryDelay(''));
        self::assertSame(1, MusicHttpClient::retryDelay('0'));
        self::assertSame(1, MusicHttpClient::retryDelay('Wed, 21 Oct 2015 07:28:00 GMT'));
    }
}
