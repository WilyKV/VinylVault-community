<?php

declare(strict_types=1);

namespace App\Tests\Unit\Entity;

use App\Entity\ShareLink;
use App\Entity\User;
use App\Enum\ShareLinkType;
use App\Enum\ShareScope;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;

class ShareLinkTest extends TestCase
{
    public function testShareLinkCreation(): void
    {
        $shareLink = new ShareLink();

        $this->assertNotEmpty($shareLink->getToken());
        $this->assertSame(64, \strlen($shareLink->getToken())); // 32 bytes = 64 hex chars
        $this->assertTrue($shareLink->isActive());
        $this->assertSame(0, $shareLink->getViewCount());
    }

    public function testDefaultValues(): void
    {
        $shareLink = new ShareLink();

        $this->assertSame(ShareLinkType::TEMPORARY, $shareLink->getType());
        $this->assertSame(ShareScope::ALL, $shareLink->getScope());
    }

    public function testSetType(): void
    {
        $shareLink = new ShareLink();

        $shareLink->setType(ShareLinkType::PERMANENT);
        $this->assertSame(ShareLinkType::PERMANENT, $shareLink->getType());

        $shareLink->setType(ShareLinkType::TEMPORARY);
        $this->assertSame(ShareLinkType::TEMPORARY, $shareLink->getType());
    }

    public function testSetScope(): void
    {
        $shareLink = new ShareLink();

        $shareLink->setScope(ShareScope::COLLECTION);
        $this->assertSame(ShareScope::COLLECTION, $shareLink->getScope());

        $shareLink->setScope(ShareScope::WISHLIST);
        $this->assertSame(ShareScope::WISHLIST, $shareLink->getScope());

        $shareLink->setScope(ShareScope::ALL);
        $this->assertSame(ShareScope::ALL, $shareLink->getScope());
    }

    public function testPermanentLinkNeverExpires(): void
    {
        $shareLink = new ShareLink();
        $shareLink->setType(ShareLinkType::PERMANENT);

        // Even with an expiration date, permanent links don't expire
        $shareLink->setExpiresAt(new DateTimeImmutable('-1 day'));

        $this->assertFalse($shareLink->isExpired());
    }

    public function testTemporaryLinkExpiration(): void
    {
        $shareLink = new ShareLink();
        $shareLink->setType(ShareLinkType::TEMPORARY);

        // Not expired yet
        $shareLink->setExpiresAt(new DateTimeImmutable('+1 hour'));
        $this->assertFalse($shareLink->isExpired());

        // Expired
        $shareLink->setExpiresAt(new DateTimeImmutable('-1 hour'));
        $this->assertTrue($shareLink->isExpired());
    }

    public function testTemporaryLinkWithoutExpirationNeverExpires(): void
    {
        $shareLink = new ShareLink();
        $shareLink->setType(ShareLinkType::TEMPORARY);
        $shareLink->setExpiresAt(null);

        $this->assertFalse($shareLink->isExpired());
    }

    public function testIsValid(): void
    {
        $shareLink = new ShareLink();
        $shareLink->setType(ShareLinkType::TEMPORARY);
        $shareLink->setExpiresAt(new DateTimeImmutable('+1 hour'));

        // Active and not expired = valid
        $this->assertTrue($shareLink->isValid());

        // Inactive = invalid
        $shareLink->deactivate();
        $this->assertFalse($shareLink->isValid());

        // Reactivate and expire
        $shareLink->setIsActive(true);
        $shareLink->setExpiresAt(new DateTimeImmutable('-1 hour'));
        $this->assertFalse($shareLink->isValid());
    }

    public function testDeactivate(): void
    {
        $shareLink = new ShareLink();
        $this->assertTrue($shareLink->isActive());

        $shareLink->deactivate();
        $this->assertFalse($shareLink->isActive());
    }

    public function testIncrementViewCount(): void
    {
        $shareLink = new ShareLink();
        $this->assertSame(0, $shareLink->getViewCount());

        $shareLink->incrementViewCount();
        $this->assertSame(1, $shareLink->getViewCount());

        $shareLink->incrementViewCount();
        $shareLink->incrementViewCount();
        $this->assertSame(3, $shareLink->getViewCount());
    }

    public function testRegenerateToken(): void
    {
        $shareLink = new ShareLink();
        $originalToken = $shareLink->getToken();

        $shareLink->regenerateToken();
        $newToken = $shareLink->getToken();

        $this->assertNotSame($originalToken, $newToken);
        $this->assertSame(64, \strlen($newToken));
    }

    public function testUserRelationship(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        $shareLink = new ShareLink();
        $shareLink->setUser($user);

        $this->assertSame($user, $shareLink->getUser());
    }
}
