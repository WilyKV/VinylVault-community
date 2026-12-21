<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Service\EncryptionService;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use RuntimeException;

class EncryptionServiceTest extends TestCase
{
    private EncryptionService $service;

    private string $appSecret = 'test-app-secret-for-unit-tests-12345';

    protected function setUp(): void
    {
        $logger = $this->createMock(LoggerInterface::class);
        $this->service = new EncryptionService($this->appSecret, $logger);
    }

    public function testEncryptDecryptRoundTrip(): void
    {
        $plaintext = 'my-discogs-oauth-token';

        $encrypted = $this->service->encrypt($plaintext);
        $decrypted = $this->service->decrypt($encrypted);

        self::assertSame($plaintext, $decrypted);
    }

    public function testEncryptProducesDifferentOutputEachCall(): void
    {
        $plaintext = 'same-token';

        $encrypted1 = $this->service->encrypt($plaintext);
        $encrypted2 = $this->service->encrypt($plaintext);

        // Due to random IV, output must differ
        self::assertNotSame($encrypted1, $encrypted2);
    }

    public function testDecryptLegacySha256Token(): void
    {
        // Simulate a token encrypted with the old SHA-256 key
        $legacyKey = hash('sha256', $this->appSecret, true);
        $plaintext = 'legacy-token-value';

        $cipher = 'aes-256-gcm';
        $ivLength = openssl_cipher_iv_length($cipher);
        $iv = openssl_random_pseudo_bytes($ivLength);
        $tag = '';
        $ciphertext = openssl_encrypt(
            $plaintext,
            $cipher,
            $legacyKey,
            \OPENSSL_RAW_DATA,
            $iv,
            $tag,
            '',
            16,
        );
        $encoded = base64_encode($iv.$tag.$ciphertext);

        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::once())
            ->method('warning')
            ->with(self::stringContains('HKDF decryption failed'));

        $service = new EncryptionService($this->appSecret, $logger);
        $decrypted = $service->decrypt($encoded);

        self::assertSame($plaintext, $decrypted);
    }

    public function testDecryptThrowsOnInvalidData(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('Invalid encrypted data');

        $this->service->decrypt('not-valid-base64!!!');
    }

    public function testDecryptThrowsOnTamperedData(): void
    {
        $this->expectException(RuntimeException::class);

        $encrypted = $this->service->encrypt('some-token');
        // Tamper with the ciphertext
        $decoded = base64_decode($encrypted, true);
        $tampered = base64_encode($decoded.'x');

        $this->service->decrypt($tampered);
    }
}
