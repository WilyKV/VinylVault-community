<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service\Subscription;

use App\DTO\Trial\TrialConsumptionResult;
use App\Entity\FeatureTrialUsage;
use App\Entity\User;
use App\Enum\SubscriptionTier;
use App\Repository\FeatureTrialUsageRepository;
use App\Service\Subscription\FeatureTrialService;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

class FeatureTrialServiceTest extends TestCase
{
    private FeatureTrialService $service;

    private MockObject&EntityManagerInterface $em;

    private MockObject&FeatureTrialUsageRepository $repo;

    protected function setUp(): void
    {
        $this->em = $this->createMock(EntityManagerInterface::class);
        $this->repo = $this->createMock(FeatureTrialUsageRepository::class);

        $this->service = new FeatureTrialService($this->em, $this->repo);
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    private function createFreeUser(): User
    {
        $user = new User();
        $user->setEmail('free@example.com');
        $user->setPassword('hashed');
        $user->setSubscriptionTier(SubscriptionTier::FREE);

        return $user;
    }

    private function createTrialUsage(User $user, string $featureKey, DateTimeImmutable $consumedAt): FeatureTrialUsage
    {
        $usage = new FeatureTrialUsage();
        $usage->setUser($user);
        $usage->setFeatureKey($featureKey);
        $usage->setConsumedAt($consumedAt);

        return $usage;
    }

    // =========================================================================
    // hasUsedTrial
    // =========================================================================

    public function testHasUsedTrialReturnsFalseWhenNoUsage(): void
    {
        // Arrange
        $user = $this->createFreeUser();
        $this->repo->expects($this->once())
            ->method('hasConsumed')
            ->with($user, 'rpm_detection')
            ->willReturn(false);

        // Act
        $result = $this->service->hasUsedTrial($user, 'rpm_detection');

        // Assert
        $this->assertFalse($result);
    }

    public function testHasUsedTrialReturnsTrueWhenUsageExists(): void
    {
        // Arrange
        $user = $this->createFreeUser();
        $this->repo->expects($this->once())
            ->method('hasConsumed')
            ->with($user, 'blind_test')
            ->willReturn(true);

        // Act
        $result = $this->service->hasUsedTrial($user, 'blind_test');

        // Assert
        $this->assertTrue($result);
    }

    // =========================================================================
    // consumeTrial
    // =========================================================================

    public function testConsumeTrialCreatesNewUsageWhenNotExists(): void
    {
        // Arrange
        $user = $this->createFreeUser();
        $this->repo->expects($this->once())
            ->method('findByUserAndFeature')
            ->with($user, 'rpm_detection')
            ->willReturn(null);

        $this->em->expects($this->once())
            ->method('persist')
            ->with($this->isInstanceOf(FeatureTrialUsage::class));

        $this->em->expects($this->once())
            ->method('flush');

        // Act
        $result = $this->service->consumeTrial($user, 'rpm_detection');

        // Assert
        $this->assertInstanceOf(TrialConsumptionResult::class, $result);
        $this->assertTrue($result->consumed);
        $this->assertFalse($result->alreadyConsumed);
        $this->assertSame('rpm_detection', $result->featureKey);
        $this->assertInstanceOf(DateTimeImmutable::class, $result->consumedAt);
    }

    public function testConsumeTrialIsIdempotentWhenAlreadyConsumed(): void
    {
        // Arrange
        $user = $this->createFreeUser();
        $existingAt = new DateTimeImmutable('2026-01-15 10:00:00');
        $existingUsage = $this->createTrialUsage($user, 'ai_chat', $existingAt);

        $this->repo->expects($this->once())
            ->method('findByUserAndFeature')
            ->with($user, 'ai_chat')
            ->willReturn($existingUsage);

        // persist and flush must NOT be called
        $this->em->expects($this->never())->method('persist');
        $this->em->expects($this->never())->method('flush');

        // Act
        $result = $this->service->consumeTrial($user, 'ai_chat');

        // Assert
        $this->assertInstanceOf(TrialConsumptionResult::class, $result);
        $this->assertFalse($result->consumed);
        $this->assertTrue($result->alreadyConsumed);
        $this->assertSame('ai_chat', $result->featureKey);
        $this->assertSame($existingAt, $result->consumedAt);
    }

    // =========================================================================
    // getTrialStatusForUser
    // =========================================================================

    public function testGetTrialStatusReturnsCompleteMapForAllEligibleFeatures(): void
    {
        // Arrange
        $user = $this->createFreeUser();

        // Simulate 3 consumed features
        $consumedFeatures = ['rpm_detection', 'blind_test', 'ai_chat'];
        $this->repo->method('hasConsumed')
            ->willReturnCallback(static fn (User $u, string $key) => \in_array($key, $consumedFeatures, true));

        // Act
        $status = $this->service->getTrialStatusForUser($user);

        // Assert — all eligible features are present in the map
        foreach (FeatureTrialService::TRIAL_ELIGIBLE_FEATURES as $featureKey) {
            $this->assertArrayHasKey($featureKey, $status, \sprintf('Key "%s" is missing from trial status map', $featureKey));
            $this->assertIsBool($status[$featureKey]);
        }

        // Consumed features are marked true
        $this->assertTrue($status['rpm_detection']);
        $this->assertTrue($status['blind_test']);
        $this->assertTrue($status['ai_chat']);

        // Non-consumed features are marked false
        $this->assertFalse($status['share_limited']);
        $this->assertFalse($status['digger_notebook']);
    }

    public function testGetTrialStatusReturnsAllFalseForNewUser(): void
    {
        // Arrange
        $user = $this->createFreeUser();
        $this->repo->method('hasConsumed')->willReturn(false);

        // Act
        $status = $this->service->getTrialStatusForUser($user);

        // Assert — every feature is unconsumed
        foreach ($status as $featureKey => $consumed) {
            $this->assertFalse($consumed, \sprintf('Feature "%s" should not be consumed for a new user', $featureKey));
        }

        // Map contains exactly the eligible features
        $this->assertEqualsCanonicalizing(
            FeatureTrialService::TRIAL_ELIGIBLE_FEATURES,
            array_keys($status),
        );
    }

    // =========================================================================
    // getRemainingTrialsCount
    // =========================================================================

    public function testGetRemainingTrialsCountReturnsCorrectCount(): void
    {
        // Arrange — 9 eligible features, 3 consumed
        $user = $this->createFreeUser();
        $consumedFeatures = ['rpm_detection', 'blind_test', 'community_vote'];
        $totalEligible = \count(FeatureTrialService::TRIAL_ELIGIBLE_FEATURES);
        $totalConsumed = \count($consumedFeatures);

        $this->repo->method('hasConsumed')
            ->willReturnCallback(static fn (User $u, string $key) => \in_array($key, $consumedFeatures, true));

        // Act
        $remaining = $this->service->getRemainingTrialsCount($user);

        // Assert
        $this->assertSame($totalEligible - $totalConsumed, $remaining);
    }

    public function testGetRemainingTrialsCountReturnsZeroWhenAllConsumed(): void
    {
        // Arrange
        $user = $this->createFreeUser();
        $this->repo->method('hasConsumed')->willReturn(true);

        // Act
        $remaining = $this->service->getRemainingTrialsCount($user);

        // Assert
        $this->assertSame(0, $remaining);
    }

    public function testGetRemainingTrialsCountReturnsFullCountForNewUser(): void
    {
        // Arrange
        $user = $this->createFreeUser();
        $this->repo->method('hasConsumed')->willReturn(false);

        // Act
        $remaining = $this->service->getRemainingTrialsCount($user);

        // Assert
        $this->assertSame(\count(FeatureTrialService::TRIAL_ELIGIBLE_FEATURES), $remaining);
    }
}
