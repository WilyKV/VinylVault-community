<?php

declare(strict_types=1);

namespace App\Tests\Unit\Entity;

use App\Entity\RefreshToken;
use App\Entity\User;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;

class RefreshTokenTest extends TestCase
{
    private User $user;

    protected function setUp(): void
    {
        $this->user = new User();
        $this->user->setEmail('test@example.com');
        $this->user->setPassword('hashed');
    }

    public function testConstructorGeneratesUniqueToken(): void
    {
        $expiresAt = new DateTimeImmutable('+30 days');
        $token1 = new RefreshToken($this->user, $expiresAt);
        $token2 = new RefreshToken($this->user, $expiresAt);

        $this->assertNotSame($token1->getToken(), $token2->getToken());
    }

    public function testTokenIs128CharsHex(): void
    {
        $expiresAt = new DateTimeImmutable('+30 days');
        $token = new RefreshToken($this->user, $expiresAt);

        // bin2hex(random_bytes(64)) = 128 hex chars
        $this->assertSame(128, \strlen($token->getToken()));
        $this->assertMatchesRegularExpression('/^[0-9a-f]+$/', $token->getToken());
    }

    public function testGetUser(): void
    {
        $expiresAt = new DateTimeImmutable('+30 days');
        $token = new RefreshToken($this->user, $expiresAt);

        $this->assertSame($this->user, $token->getUser());
    }

    public function testGetExpiresAt(): void
    {
        $expiresAt = new DateTimeImmutable('+30 days');
        $token = new RefreshToken($this->user, $expiresAt);

        $this->assertSame($expiresAt, $token->getExpiresAt());
    }

    public function testIsExpiredReturnsFalseForFutureToken(): void
    {
        $expiresAt = new DateTimeImmutable('+30 days');
        $token = new RefreshToken($this->user, $expiresAt);

        $this->assertFalse($token->isExpired());
    }

    public function testIsExpiredReturnsTrueForPastToken(): void
    {
        $expiresAt = new DateTimeImmutable('-1 second');
        $token = new RefreshToken($this->user, $expiresAt);

        $this->assertTrue($token->isExpired());
    }

    public function testCreatedAtIsSetToNow(): void
    {
        $before = new DateTimeImmutable();
        $expiresAt = new DateTimeImmutable('+30 days');
        $token = new RefreshToken($this->user, $expiresAt);
        $after = new DateTimeImmutable();

        $this->assertGreaterThanOrEqual($before, $token->getCreatedAt());
        $this->assertLessThanOrEqual($after, $token->getCreatedAt());
    }
}
