<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Service\DeezerService;
use PHPUnit\Framework\TestCase;

final class DeezerServiceTest extends TestCase
{
    public function testReadsTheExpiryFromAnEncodedDeezerPreviewUrl(): void
    {
        $url = 'https://cdnt-preview.dzcdn.net/api/1/example.mp3?hdnea=exp%3D1797840000%7Eacl%3D%2Fapi%2F*';

        self::assertSame(1797840000, DeezerService::previewExpiresAt($url));
    }

    public function testIgnoresMissingOrUnrecognisedExpiry(): void
    {
        self::assertNull(DeezerService::previewExpiresAt(null));
        self::assertNull(DeezerService::previewExpiresAt('https://cdnt-preview.dzcdn.net/example.mp3?hdnea=exp%3Dinvalid'));
    }
}
