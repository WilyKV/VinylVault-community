<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service\Subscription\Quota;

use App\Entity\User;
use App\Enum\SubscriptionTier;
use App\Repository\SubscriptionPlanRepository;
use App\Repository\VinylRepository;
use App\Service\Subscription\PlanResolverService;
use App\Service\Subscription\Quota\WishlistQuotaChecker;
use DateTimeImmutable;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

class WishlistQuotaCheckerTest extends TestCase
{
    private MockObject&VinylRepository $vinylRepository;

    private WishlistQuotaChecker $checker;

    protected function setUp(): void
    {
        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn(null);

        $planResolver = new PlanResolverService($planRepository);

        $this->vinylRepository = $this->createMock(VinylRepository::class);
        $this->vinylRepository->method('countByUserAndStatus')->willReturn(0);

        $this->checker = new WishlistQuotaChecker($planResolver, $this->vinylRepository);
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

    public function testGetLimitForFreeUserIs5(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $limit = $this->checker->getLimit($user);

        // Assert
        $this->assertSame(5, $limit);
    }

    public function testGetLimitForStandardUserIs25(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $limit = $this->checker->getLimit($user);

        // Assert
        $this->assertSame(25, $limit);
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

    public function testGetLimitRespectsCustomWishlistLimit(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $user->setCustomWishlistLimit(50);

        // Act
        $limit = $this->checker->getLimit($user);

        // Assert — custom limit wins over tier default
        $this->assertSame(50, $limit);
    }
}
