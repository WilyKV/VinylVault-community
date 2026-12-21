<?php

declare(strict_types=1);

namespace App\Tests\Unit\Entity;

use App\Entity\FeatureTrialUsage;
use App\Entity\User;
use App\Enum\SubscriptionTier;
use DateTimeImmutable;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

class FeatureTrialUsageTest extends TestCase
{
    // =========================================================================
    // Helpers
    // =========================================================================

    private function createUser(): User
    {
        $user = new User();
        $user->setEmail('trial@example.com');
        $user->setPassword('hashed');
        $user->setSubscriptionTier(SubscriptionTier::FREE);

        return $user;
    }

    // =========================================================================
    // Structure
    // =========================================================================

    public function testEntityHasRequiredFields(): void
    {
        // Arrange
        $usage = new FeatureTrialUsage();
        $user = $this->createUser();
        $at = new DateTimeImmutable('2026-05-04 08:00:00');

        // Act
        $usage->setUser($user);
        $usage->setFeatureKey('rpm_detection');
        $usage->setConsumedAt($at);

        // Assert — getters return the expected values
        $this->assertNull($usage->getId(), 'id is null before persistence');
        $this->assertSame($user, $usage->getUser());
        $this->assertSame('rpm_detection', $usage->getFeatureKey());
        $this->assertSame($at, $usage->getConsumedAt());
    }

    // =========================================================================
    // consumedAt default
    // =========================================================================

    public function testConsumedAtDefaultsToNowOnConstruction(): void
    {
        // Arrange
        $before = new DateTimeImmutable();

        // Act
        $usage = new FeatureTrialUsage();

        $after = new DateTimeImmutable();

        // Assert — consumedAt is set automatically and is between before and after
        $consumedAt = $usage->getConsumedAt();
        $this->assertInstanceOf(DateTimeImmutable::class, $consumedAt);
        $this->assertGreaterThanOrEqual($before, $consumedAt);
        $this->assertLessThanOrEqual($after, $consumedAt);
    }

    // =========================================================================
    // featureKey constraints
    // =========================================================================

    public function testFeatureKeyCanBeSetToKnownEligibleValues(): void
    {
        // Arrange
        $usage = new FeatureTrialUsage();
        $eligibleKeys = [
            'rpm_detection', 'share_limited', 'digger_notebook',
            'financial_analysis_basic', 'maintenance_journal', 'personal_page',
            'blind_test', 'community_vote', 'ai_chat',
        ];

        foreach ($eligibleKeys as $key) {
            // Act
            $usage->setFeatureKey($key);

            // Assert
            $this->assertSame($key, $usage->getFeatureKey(), \sprintf('Feature key "%s" should be stored as-is', $key));
        }
    }

    public function testFeatureKeyMustBeNonEmpty(): void
    {
        // Arrange
        $usage = new FeatureTrialUsage();

        // Act & Assert — the entity must reject an empty string
        $this->expectException(InvalidArgumentException::class);
        $usage->setFeatureKey('');
    }

    // =========================================================================
    // User association
    // =========================================================================

    public function testUserAssociationIsStoredByReference(): void
    {
        // Arrange
        $usage = new FeatureTrialUsage();
        $user = $this->createUser();

        // Act
        $usage->setUser($user);

        // Assert — same object reference, not a clone
        $this->assertSame($user, $usage->getUser());
    }

    // =========================================================================
    // consumedAt override
    // =========================================================================

    public function testConsumedAtCanBeOverridden(): void
    {
        // Arrange
        $usage = new FeatureTrialUsage();
        $specificAt = new DateTimeImmutable('2026-01-01 00:00:00');

        // Act
        $usage->setConsumedAt($specificAt);

        // Assert
        $this->assertSame($specificAt, $usage->getConsumedAt());
    }
}
