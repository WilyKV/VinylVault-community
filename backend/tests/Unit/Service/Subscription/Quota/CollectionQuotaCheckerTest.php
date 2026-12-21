<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service\Subscription\Quota;

use App\Entity\User;
use App\Enum\RecordStatus;
use App\Enum\SubscriptionTier;
use App\Repository\SubscriptionPlanRepository;
use App\Repository\VinylRepository;
use App\Service\Subscription\PlanResolverService;
use App\Service\Subscription\Quota\CollectionQuotaChecker;
use DateTimeImmutable;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

class CollectionQuotaCheckerTest extends TestCase
{
    private MockObject&VinylRepository $vinylRepository;

    private CollectionQuotaChecker $checker;

    protected function setUp(): void
    {
        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn(null);

        $planResolver = new PlanResolverService($planRepository);

        $this->vinylRepository = $this->createMock(VinylRepository::class);
        $this->vinylRepository->method('countByUserAndStatus')->willReturn(0);

        $this->checker = new CollectionQuotaChecker($planResolver, $this->vinylRepository);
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

    public function testGetLimitForFreeUserIs50(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $limit = $this->checker->getLimit($user);

        // Assert
        $this->assertSame(50, $limit);
    }

    public function testGetLimitForStandardUserIs250(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $limit = $this->checker->getLimit($user);

        // Assert
        $this->assertSame(250, $limit);
    }

    public function testGetLimitForPremiumUserIs500(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::PREMIUM);
        $user->setSubscriptionExpiresAt(new DateTimeImmutable('+1 month'));

        // Act
        $limit = $this->checker->getLimit($user);

        // Assert
        $this->assertSame(500, $limit);
    }

    public function testGetLimitRespectsCustomCollectionLimit(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $user->setCustomCollectionLimit(999);

        // Act
        $limit = $this->checker->getLimit($user);

        // Assert — custom limit wins over tier default
        $this->assertSame(999, $limit);
    }

    // =========================================================================
    // canPerform
    // =========================================================================

    public function testCanPerformReturnsTrueWhenBelowLimit(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        $vinylRepository = $this->createMock(VinylRepository::class);
        $vinylRepository->method('countByUserAndStatus')->with($user, RecordStatus::OWNED)->willReturn(49);

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn(null);
        $planResolver = new PlanResolverService($planRepository);

        $checker = new CollectionQuotaChecker($planResolver, $vinylRepository);

        // Act — FREE limit is 50, current is 49
        $result = $checker->canPerform($user);

        // Assert
        $this->assertTrue($result);
    }

    public function testCanPerformReturnsFalseWhenAtLimit(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        $vinylRepository = $this->createMock(VinylRepository::class);
        $vinylRepository->method('countByUserAndStatus')->with($user, RecordStatus::OWNED)->willReturn(50);

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn(null);
        $planResolver = new PlanResolverService($planRepository);

        $checker = new CollectionQuotaChecker($planResolver, $vinylRepository);

        // Act — FREE limit is 50, current is 50
        $result = $checker->canPerform($user);

        // Assert
        $this->assertFalse($result);
    }
}
