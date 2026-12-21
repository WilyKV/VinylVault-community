<?php

declare(strict_types=1);

namespace App\Tests\Unit\Entity;

use App\Entity\User;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;

class UserTest extends TestCase
{
    // =========================================================================
    // grandfatheredUntil — new field for T2 grandfathering mechanism
    // =========================================================================

    public function testGrandfatheredUntilDefaultsToNull(): void
    {
        // Arrange
        $user = new User();

        // Act
        $value = $user->getGrandfatheredUntil();

        // Assert
        $this->assertNull($value);
    }

    public function testCanSetAndGetGrandfatheredUntil(): void
    {
        // Arrange
        $user = new User();
        $date = new DateTimeImmutable('2027-01-01 00:00:00');

        // Act
        $result = $user->setGrandfatheredUntil($date);
        $retrieved = $user->getGrandfatheredUntil();

        // Assert — fluent setter returns self, value is stored exactly
        $this->assertSame($user, $result);
        $this->assertSame($date, $retrieved);
    }

    public function testCanClearGrandfatheredUntilBySettingNull(): void
    {
        // Arrange
        $user = new User();
        $user->setGrandfatheredUntil(new DateTimeImmutable('+1 year'));

        // Act
        $user->setGrandfatheredUntil(null);

        // Assert
        $this->assertNull($user->getGrandfatheredUntil());
    }
}
