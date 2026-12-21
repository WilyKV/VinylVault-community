<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Entity\User;
use App\Service\EncryptionService;
use App\Service\TwoFactorService;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use RuntimeException;

class TwoFactorServiceTest extends TestCase
{
    private TwoFactorService $service;

    private MockObject&EncryptionService $encryptionService;

    protected function setUp(): void
    {
        $this->encryptionService = $this->createMock(EncryptionService::class);
        $this->service = new TwoFactorService($this->encryptionService);
    }

    public function testVerifyCodeReturnsTrueWhen2FADisabled(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');
        // 2FA is disabled by default

        $result = $this->service->verifyCode($user, '123456');
        $this->assertTrue($result);
    }

    public function testVerifyCodeReturnsFalseWhenNoSecret(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');
        $user->setTwoFactorEnabled(true);
        // twoFactorSecret is null

        $result = $this->service->verifyCode($user, '123456');
        $this->assertFalse($result);
    }

    public function testVerifyCodeReturnsFalseWhenDecryptionFails(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');
        $user->setTwoFactorEnabled(true);
        $user->setTwoFactorSecret('encrypted_secret');

        $this->encryptionService->expects($this->once())
            ->method('decrypt')
            ->with('encrypted_secret')
            ->willThrowException(new RuntimeException('Decryption failed'));

        $result = $this->service->verifyCode($user, '123456');
        $this->assertFalse($result);
    }

    public function testGenerateSecretLength(): void
    {
        $secret = $this->service->generateSecret(16);
        $this->assertSame(16, \strlen($secret));
    }

    public function testGenerateSecretOnlyBase32Chars(): void
    {
        $secret = $this->service->generateSecret(32);
        $this->assertMatchesRegularExpression('/^[A-Z2-7]+$/', $secret);
    }

    public function testGenerateQrCodeUrlFormat(): void
    {
        $url = $this->service->generateQrCodeUrl('MYSECRET', 'user@example.com', 'VinylVault');
        $this->assertStringStartsWith('otpauth://totp/', $url);
        $this->assertStringContainsString('secret=MYSECRET', $url);
        $this->assertStringContainsString('issuer=VinylVault', $url);
        $this->assertStringContainsString('digits=6', $url);
        $this->assertStringContainsString('period=30', $url);
    }

    public function testGenerateQrCodeUrlContainsEncodedEmail(): void
    {
        $url = $this->service->generateQrCodeUrl('MYSECRET', 'user@example.com');
        $this->assertStringContainsString(urlencode('user@example.com'), $url);
    }
}
