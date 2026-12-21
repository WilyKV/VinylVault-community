<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service\Subscription;

use App\Entity\User;
use App\Enum\SubscriptionTier;
use App\Repository\SubscriptionPlanRepository;
use App\Service\Subscription\PlanResolverService;
use DateTimeImmutable;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

class PlanResolverServiceTest extends TestCase
{
    private MockObject&SubscriptionPlanRepository $planRepository;

    private PlanResolverService $planResolver;

    protected function setUp(): void
    {
        $this->planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $this->planRepository->method('findBySlug')->willReturn(null);

        $this->planResolver = new PlanResolverService($this->planRepository);
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    private function createUserWithTier(SubscriptionTier $tier): User
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('password');
        $user->setSubscriptionTier($tier);

        return $user;
    }

    private function createPremiumUserWithExpiry(DateTimeImmutable $expiresAt): User
    {
        $user = $this->createUserWithTier(SubscriptionTier::PREMIUM);
        $user->setSubscriptionExpiresAt($expiresAt);

        return $user;
    }

    private function createFreeUserWithGrandfathering(DateTimeImmutable $grandfatheredUntil): User
    {
        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $user->setGrandfatheredUntil($grandfatheredUntil);

        return $user;
    }

    // =========================================================================
    // resolveTier — basic tiers
    // =========================================================================

    public function testResolveTierReturnsStandardForActiveStandardUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $tier = $this->planResolver->getUserTier($user);

        // Assert
        $this->assertSame(SubscriptionTier::STANDARD, $tier);
    }

    public function testResolveTierReturnsFreeForActiveFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $tier = $this->planResolver->getUserTier($user);

        // Assert
        $this->assertSame(SubscriptionTier::FREE, $tier);
    }

    public function testResolveTierReturnsTierAsIsForActivePremium(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Act
        $tier = $this->planResolver->getUserTier($user);

        // Assert
        $this->assertSame(SubscriptionTier::PREMIUM, $tier);
    }

    public function testResolveTierReturnsPremiumWhenNoExpiryDateSet(): void
    {
        // Arrange — PREMIUM with no expiry = permanent premium
        $user = $this->createUserWithTier(SubscriptionTier::PREMIUM);

        // Act
        $tier = $this->planResolver->getUserTier($user);

        // Assert
        $this->assertSame(SubscriptionTier::PREMIUM, $tier);
    }

    // =========================================================================
    // resolveTier — expired Premium downgrades to STANDARD
    // =========================================================================

    public function testResolveTierDowngradesExpiredPremiumToStandard(): void
    {
        // Arrange — Premium with past expiry date
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('-1 day'));

        // Act
        $tier = $this->planResolver->getUserTier($user);

        // Assert — not FREE, not PREMIUM: must be STANDARD
        $this->assertSame(SubscriptionTier::STANDARD, $tier);
    }

    public function testResolveTierDowngradesJustExpiredPremiumToStandard(): void
    {
        // Arrange — expired just 1 second ago
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('-1 second'));

        // Act
        $tier = $this->planResolver->getUserTier($user);

        // Assert
        $this->assertSame(SubscriptionTier::STANDARD, $tier);
    }

    // =========================================================================
    // resolveTier — grandfathering logic
    // =========================================================================

    public function testResolveTierReturnsStandardWhenFreeUserIsGrandfathered(): void
    {
        // Arrange — FREE user with active grandfathering
        $user = $this->createFreeUserWithGrandfathering(new DateTimeImmutable('+6 months'));

        // Act
        $tier = $this->planResolver->getUserTier($user);

        // Assert — grandfathered FREE user gets STANDARD access
        $this->assertSame(SubscriptionTier::STANDARD, $tier);
    }

    public function testResolveTierReturnsFreeWhenGrandfatheringExpired(): void
    {
        // Arrange — FREE user whose grandfathering period has ended
        $user = $this->createFreeUserWithGrandfathering(new DateTimeImmutable('-1 day'));

        // Act
        $tier = $this->planResolver->getUserTier($user);

        // Assert — grandfathering is over, user is plain FREE
        $this->assertSame(SubscriptionTier::FREE, $tier);
    }

    public function testResolveTierReturnsFreeWhenGrandfatheredUntilIsNull(): void
    {
        // Arrange — FREE user with no grandfathering set (default)
        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        // grandfatheredUntil is null by default

        // Act
        $tier = $this->planResolver->getUserTier($user);

        // Assert
        $this->assertSame(SubscriptionTier::FREE, $tier);
    }

    public function testResolveTierGrandfatheringDoesNotAffectStandardUser(): void
    {
        // Arrange — STANDARD user with a grandfatheredUntil set (edge case: should stay STANDARD)
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);
        $user->setGrandfatheredUntil(new DateTimeImmutable('+6 months'));

        // Act
        $tier = $this->planResolver->getUserTier($user);

        // Assert — grandfathering only upgrades FREE to STANDARD; STANDARD stays STANDARD
        $this->assertSame(SubscriptionTier::STANDARD, $tier);
    }
}
