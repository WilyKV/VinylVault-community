<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service\Subscription\Quota;

use App\Entity\User;
use App\Enum\SubscriptionTier;
use App\Repository\RecordShopRepository;
use App\Repository\SubscriptionPlanRepository;
use App\Service\Subscription\PlanResolverService;
use App\Service\Subscription\Quota\DiggerQuotaChecker;
use DateTimeImmutable;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

class DiggerQuotaCheckerTest extends TestCase
{
    private MockObject&RecordShopRepository $recordShopRepository;

    private DiggerQuotaChecker $checker;

    protected function setUp(): void
    {
        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn(null);

        $planResolver = new PlanResolverService($planRepository);

        $this->recordShopRepository = $this->createMock(RecordShopRepository::class);
        $this->recordShopRepository->method('countByUser')->willReturn(0);

        $this->checker = new DiggerQuotaChecker($planResolver, $this->recordShopRepository);
    }

    private function createUserWithTier(SubscriptionTier $tier): User
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('password');
        $user->setSubscriptionTier($tier);

        return $user;
    }

    // =========================================================================
    // getLimit — tier-based limits
    // =========================================================================

    public function testGetLimitForFreeUserIs0(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $limit = $this->checker->getLimit($user);

        // Assert
        $this->assertSame(0, $limit);
    }

    public function testGetLimitForStandardUserIs5(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $limit = $this->checker->getLimit($user);

        // Assert
        $this->assertSame(5, $limit);
    }

    public function testGetLimitForPremiumUserIs50(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::PREMIUM);
        $user->setSubscriptionExpiresAt(new DateTimeImmutable('+1 month'));

        // Act
        $limit = $this->checker->getLimit($user);

        // Assert
        $this->assertSame(50, $limit);
    }

    // =========================================================================
    // canPerform
    // =========================================================================

    public function testCanPerformReturnsFalseForFreeUser(): void
    {
        // Arrange — FREE: limit = 0, always denied
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $result = $this->checker->canPerform($user);

        // Assert
        $this->assertFalse($result);
    }

    public function testCanPerformReturnsTrueForStandardUserBelowLimit(): void
    {
        // Arrange — STANDARD: limit = 5, current = 3
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        $recordShopRepository = $this->createMock(RecordShopRepository::class);
        $recordShopRepository->method('countByUser')->with($user)->willReturn(3);

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn(null);
        $planResolver = new PlanResolverService($planRepository);

        $checker = new DiggerQuotaChecker($planResolver, $recordShopRepository);

        // Act
        $result = $checker->canPerform($user);

        // Assert
        $this->assertTrue($result);
    }

    public function testCanPerformReturnsFalseForStandardUserAtLimit(): void
    {
        // Arrange — STANDARD: limit = 5, current = 5
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        $recordShopRepository = $this->createMock(RecordShopRepository::class);
        $recordShopRepository->method('countByUser')->with($user)->willReturn(5);

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn(null);
        $planResolver = new PlanResolverService($planRepository);

        $checker = new DiggerQuotaChecker($planResolver, $recordShopRepository);

        // Act
        $result = $checker->canPerform($user);

        // Assert
        $this->assertFalse($result);
    }
}
