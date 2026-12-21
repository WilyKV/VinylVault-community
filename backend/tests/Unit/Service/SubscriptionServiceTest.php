<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Entity\SubscriptionPlan;
use App\Entity\User;
use App\Enum\SubscriptionTier;
use App\Repository\AiUsageLogRepository;
use App\Repository\BlindTestCreationLogRepository;
use App\Repository\BlindTestRepository;
use App\Repository\RecordShopRepository;
use App\Repository\ShareLinkRepository;
use App\Repository\SubscriptionPlanRepository;
use App\Repository\VinylRepository;
use App\Repository\VotePollRepository;
use App\Service\Subscription\PlanResolverService;
use App\Service\Subscription\Quota\AiQuotaChecker;
use App\Service\Subscription\Quota\BlindTestQuotaChecker;
use App\Service\Subscription\Quota\CollectionQuotaChecker;
use App\Service\Subscription\Quota\DiggerQuotaChecker;
use App\Service\Subscription\Quota\ShareLinkQuotaChecker;
use App\Service\Subscription\Quota\VotePollQuotaChecker;
use App\Service\Subscription\Quota\WishlistQuotaChecker;
use App\Service\SubscriptionService;
use DateTimeImmutable;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

class SubscriptionServiceTest extends TestCase
{
    private SubscriptionService $subscriptionService;

    private MockObject&SubscriptionPlanRepository $planRepository;

    private MockObject&VinylRepository $vinylRepository;

    private MockObject&ShareLinkRepository $shareLinkRepository;

    private MockObject&BlindTestRepository $blindTestRepository;

    private MockObject&BlindTestCreationLogRepository $blindTestCreationLogRepository;

    private MockObject&VotePollRepository $votePollRepository;

    private MockObject&RecordShopRepository $recordShopRepository;

    private MockObject&AiUsageLogRepository $aiUsageLogRepository;

    protected function setUp(): void
    {
        $this->planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $this->vinylRepository = $this->createMock(VinylRepository::class);
        $this->shareLinkRepository = $this->createMock(ShareLinkRepository::class);
        $this->blindTestRepository = $this->createMock(BlindTestRepository::class);
        $this->blindTestCreationLogRepository = $this->createMock(BlindTestCreationLogRepository::class);
        $this->votePollRepository = $this->createMock(VotePollRepository::class);
        $this->recordShopRepository = $this->createMock(RecordShopRepository::class);
        $this->aiUsageLogRepository = $this->createMock(AiUsageLogRepository::class);

        // Return null so the service uses fallback constants
        $this->planRepository->method('findBySlug')->willReturn(null);

        // Default count returns
        $this->vinylRepository->method('countByUserAndStatus')->willReturn(0);
        $this->shareLinkRepository->method('countByUser')->willReturn(0);
        $this->recordShopRepository->method('countByUser')->willReturn(0);
        $this->blindTestRepository->method('countByUserSince')->willReturn(0);
        $this->blindTestCreationLogRepository->method('countByUserSince')->willReturn(0);
        $this->votePollRepository->method('countByUserSince')->willReturn(0);
        $this->aiUsageLogRepository->method('countProposalMessagesForUserSince')->willReturn(0);
        $this->aiUsageLogRepository->method('countMessagesForUserSince')->willReturn(0);
        $this->aiUsageLogRepository->method('sumCostCentsForUserSince')->willReturn(0);

        $this->subscriptionService = $this->buildSubscriptionService();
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

    private function buildSubscriptionService(
        ?SubscriptionPlanRepository $planRepository = null,
        ?BlindTestCreationLogRepository $blindTestCreationLogRepository = null,
        ?VotePollRepository $votePollRepository = null,
        ?RecordShopRepository $recordShopRepository = null,
        ?AiUsageLogRepository $aiUsageLogRepository = null,
    ): SubscriptionService {
        $resolvedPlanRepository = $planRepository ?? $this->planRepository;
        $resolvedBlindTestCreationLogRepository = $blindTestCreationLogRepository ?? $this->blindTestCreationLogRepository;
        $resolvedVotePollRepository = $votePollRepository ?? $this->votePollRepository;
        $resolvedRecordShopRepository = $recordShopRepository ?? $this->recordShopRepository;
        $resolvedAiUsageLogRepository = $aiUsageLogRepository ?? $this->aiUsageLogRepository;

        $planResolver = new PlanResolverService($resolvedPlanRepository);

        return new SubscriptionService(
            $planResolver,
            new CollectionQuotaChecker($planResolver, $this->vinylRepository),
            new WishlistQuotaChecker($planResolver, $this->vinylRepository),
            new ShareLinkQuotaChecker($planResolver, $this->shareLinkRepository),
            new DiggerQuotaChecker($planResolver, $resolvedRecordShopRepository),
            new BlindTestQuotaChecker($planResolver, $resolvedBlindTestCreationLogRepository),
            new VotePollQuotaChecker($planResolver, $resolvedVotePollRepository),
            new AiQuotaChecker($planResolver, $resolvedAiUsageLogRepository),
        );
    }

    // =========================================================================
    // getUserTier
    // =========================================================================

    public function testGetUserTierReturnsFreeTier(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $tier = $this->subscriptionService->getUserTier($user);

        // Assert
        $this->assertSame(SubscriptionTier::FREE, $tier);
    }

    public function testGetUserTierReturnsStandardTier(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $tier = $this->subscriptionService->getUserTier($user);

        // Assert
        $this->assertSame(SubscriptionTier::STANDARD, $tier);
    }

    public function testGetUserTierReturnsPremiumTier(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Act
        $tier = $this->subscriptionService->getUserTier($user);

        // Assert
        $this->assertSame(SubscriptionTier::PREMIUM, $tier);
    }

    public function testGetUserTierDowngradesToStandardWhenPremiumExpired(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('-1 day'));

        // Act
        $tier = $this->subscriptionService->getUserTier($user);

        // Assert
        $this->assertSame(SubscriptionTier::STANDARD, $tier);
    }

    public function testGetUserTierReturnsPremiumWhenNoExpiryDateSet(): void
    {
        // Arrange
        // A premium user with no expiry date should stay premium (null = no expiration check)
        $user = $this->createUserWithTier(SubscriptionTier::PREMIUM);
        // No setSubscriptionExpiresAt call → expiresAt is null

        // Act
        $tier = $this->subscriptionService->getUserTier($user);

        // Assert
        $this->assertSame(SubscriptionTier::PREMIUM, $tier);
    }

    public function testGetUserTierDoesNotDowngradeStandardWhenNoExpiryDate(): void
    {
        // Arrange
        // STANDARD tier expiration check only applies to PREMIUM
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $tier = $this->subscriptionService->getUserTier($user);

        // Assert
        $this->assertSame(SubscriptionTier::STANDARD, $tier);
    }

    // =========================================================================
    // canAccessFeature — tier FREE
    // =========================================================================

    public function testCanAccessFeatureForFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Assert
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'scan'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'view_prices'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'collection'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'wishlist'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'digger_notebook'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'rpm_detection'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'blind_test'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'ai_chat'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'recommendations'));
    }

    // =========================================================================
    // canAccessFeature — tier STANDARD
    // =========================================================================

    public function testCanAccessFeatureForStandardUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Assert
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'scan'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'collection'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'wishlist'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'rpm_detection'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'share_limited'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'digger_notebook'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'financial_analysis_basic'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'share'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'financial_analysis_advanced'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'recommendations'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'blind_test'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'ai_chat'));
    }

    public function testStandardCanAccessRpmDetection(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Assert
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'rpm_detection'));
    }

    public function testStandardCanAccessShareLimitedButNotShare(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Assert
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'share_limited'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'share'));
    }

    public function testStandardCanAccessFinancialAnalysisBasicButNotAdvanced(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Assert
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'financial_analysis_basic'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'financial_analysis_advanced'));
    }

    public function testStandardCanAccessDiggerNotebook(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Assert
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'digger_notebook'));
    }

    public function testStandardCannotAccessBlindTestAiChatRecommendations(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Assert
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'blind_test'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'ai_chat'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'recommendations'));
    }

    public function testFreeCanAccessOnlyScanViewPricesCollectionWishlist(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Assert — only the four basic features
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'scan'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'view_prices'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'collection'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'wishlist'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'rpm_detection'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'share_limited'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'digger_notebook'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'financial_analysis_basic'));
    }

    public function testPremiumCanAccessAllFeatures(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Assert — all features including premium-only
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'scan'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'rpm_detection'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'share'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'digger_notebook'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'financial_analysis_basic'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'financial_analysis_advanced'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'maintenance_journal'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'personal_page'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'recommendations'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'blind_test'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'community_vote'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'ai_chat'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'social_share'));
    }

    // =========================================================================
    // canAccessFeature — tier PREMIUM
    // =========================================================================

    public function testCanAccessFeatureForPremiumUser(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Assert
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'scan'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'collection'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'wishlist'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'digger_notebook'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'recommendations'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'maintenance_journal'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'blind_test'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'ai_chat'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'community_vote'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'personal_page'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'financial_analysis_basic'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'financial_analysis_advanced'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'social_share'));
    }

    public function testCanAccessFeatureForExpiredPremiumUserFallsBackToStandardFeatures(): void
    {
        // Arrange
        // An expired premium user should be treated as STANDARD
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('-1 day'));

        // Act & Assert — STANDARD features still accessible
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'scan'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'rpm_detection'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'digger_notebook'));
        // Premium-only features no longer accessible
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'blind_test'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'ai_chat'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'financial_analysis_advanced'));
    }

    public function testCanAccessFeatureReturnsFalseForUnknownFeature(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Act & Assert
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'non_existent_feature'));
    }

    // =========================================================================
    // canAccessFeature — via DB plan override
    // =========================================================================

    public function testCanAccessFeatureUsesDbPlanFeaturesWhenPlanExists(): void
    {
        // Arrange
        $plan = new SubscriptionPlan();
        $plan->setSlug('free');
        $plan->setName('Gratuit DB');
        $plan->setFeatures(['scan', 'custom_db_feature', 'collection']);

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn($plan);

        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $service = $this->buildSubscriptionService(planRepository: $planRepository);

        // Act & Assert — DB plan features override fallback constants
        $this->assertTrue($service->canAccessFeature($user, 'custom_db_feature'));
        $this->assertTrue($service->canAccessFeature($user, 'scan'));
        // Feature absent from DB plan even if it would be in fallback
        $this->assertFalse($service->canAccessFeature($user, 'wishlist'));
    }

    public function testCanAccessFeatureFallsBackToConstantsWhenDbPlanHasEmptyFeatures(): void
    {
        // Arrange
        $plan = new SubscriptionPlan();
        $plan->setSlug('free');
        $plan->setName('Gratuit DB');
        $plan->setFeatures([]); // empty features → fallback

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn($plan);

        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $service = $this->buildSubscriptionService(planRepository: $planRepository);

        // Act & Assert — empty plan.features → use constant fallback
        $this->assertTrue($service->canAccessFeature($user, 'wishlist'));
        $this->assertFalse($service->canAccessFeature($user, 'rpm_detection'));
    }

    // =========================================================================
    // getCollectionLimit
    // =========================================================================

    public function testGetCollectionLimitForFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $limit = $this->subscriptionService->getCollectionLimit($user);

        // Assert
        $this->assertSame(50, $limit);
    }

    public function testGetCollectionLimitForStandardUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $limit = $this->subscriptionService->getCollectionLimit($user);

        // Assert
        $this->assertSame(250, $limit);
    }

    public function testGetCollectionLimitForPremiumUser(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Act
        $limit = $this->subscriptionService->getCollectionLimit($user);

        // Assert
        $this->assertSame(500, $limit);
    }

    public function testGetCollectionLimitForExpiredPremiumFallsBackToStandard(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('-1 day'));

        // Act
        $limit = $this->subscriptionService->getCollectionLimit($user);

        // Assert
        $this->assertSame(250, $limit);
    }

    public function testGetCollectionLimitRespectsCustomLimitOverTierDefault(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $user->setCustomCollectionLimit(100);

        // Act
        $limit = $this->subscriptionService->getCollectionLimit($user);

        // Assert — custom limit wins over tier default (50)
        $this->assertSame(100, $limit);
    }

    public function testGetCollectionLimitRespectsCustomLimitOverDbPlan(): void
    {
        // Arrange
        $plan = new SubscriptionPlan();
        $plan->setSlug('free');
        $plan->setName('Gratuit DB');
        $plan->setCollectionLimit(50);

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn($plan);

        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $user->setCustomCollectionLimit(200);

        $service = $this->buildSubscriptionService(planRepository: $planRepository);

        // Act
        $limit = $service->getCollectionLimit($user);

        // Assert — custom limit wins over DB plan (50)
        $this->assertSame(200, $limit);
    }

    public function testGetCollectionLimitFromDbPlanWhenNoCustomLimit(): void
    {
        // Arrange
        $plan = new SubscriptionPlan();
        $plan->setSlug('free');
        $plan->setName('Gratuit DB');
        $plan->setCollectionLimit(42);

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn($plan);

        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $service = $this->buildSubscriptionService(planRepository: $planRepository);

        // Act
        $limit = $service->getCollectionLimit($user);

        // Assert — DB plan limit used
        $this->assertSame(42, $limit);
    }

    // =========================================================================
    // getWishlistLimit
    // =========================================================================

    public function testGetWishlistLimitForFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $limit = $this->subscriptionService->getWishlistLimit($user);

        // Assert
        $this->assertSame(5, $limit);
    }

    public function testGetWishlistLimitForStandardUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $limit = $this->subscriptionService->getWishlistLimit($user);

        // Assert
        $this->assertSame(25, $limit);
    }

    public function testGetWishlistLimitForPremiumUser(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Act
        $limit = $this->subscriptionService->getWishlistLimit($user);

        // Assert
        $this->assertSame(500, $limit);
    }

    public function testGetWishlistLimitRespectsCustomLimitOverTierDefault(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $user->setCustomWishlistLimit(50);

        // Act
        $limit = $this->subscriptionService->getWishlistLimit($user);

        // Assert
        $this->assertSame(50, $limit);
    }

    // =========================================================================
    // getShareLinkLimit
    // =========================================================================

    public function testGetShareLinkLimitForFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $limit = $this->subscriptionService->getShareLinkLimit($user);

        // Assert
        $this->assertSame(0, $limit);
    }

    public function testGetShareLinkLimitForStandardUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $limit = $this->subscriptionService->getShareLinkLimit($user);

        // Assert
        $this->assertSame(1, $limit);
    }

    public function testGetShareLinkLimitForPremiumUser(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Act
        $limit = $this->subscriptionService->getShareLinkLimit($user);

        // Assert
        $this->assertSame(20, $limit);
    }

    public function testGetShareLinkLimitRespectsCustomLimitOverTierDefault(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $user->setCustomShareLinkLimit(10);

        // Act
        $limit = $this->subscriptionService->getShareLinkLimit($user);

        // Assert
        $this->assertSame(10, $limit);
    }

    // =========================================================================
    // getDiggerNotebookLimit
    // =========================================================================

    public function testGetDiggerNotebookLimitForFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $limit = $this->subscriptionService->getDiggerNotebookLimit($user);

        // Assert
        $this->assertSame(0, $limit);
    }

    public function testGetDiggerNotebookLimitForStandardUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $limit = $this->subscriptionService->getDiggerNotebookLimit($user);

        // Assert
        $this->assertSame(5, $limit);
    }

    public function testGetDiggerNotebookLimitForPremiumUser(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Act
        $limit = $this->subscriptionService->getDiggerNotebookLimit($user);

        // Assert
        $this->assertSame(50, $limit);
    }

    public function testGetDiggerNotebookLimitFromDbPlanWhenSet(): void
    {
        // Arrange
        $plan = new SubscriptionPlan();
        $plan->setSlug('premium');
        $plan->setName('Premium DB');
        $plan->setDiggerNotebookLimit(99);

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn($plan);

        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));
        $service = $this->buildSubscriptionService(planRepository: $planRepository);

        // Act
        $limit = $service->getDiggerNotebookLimit($user);

        // Assert
        $this->assertSame(99, $limit);
    }

    public function testGetDiggerNotebookLimitFallsBackToConstantsWhenDbPlanLimitIsNull(): void
    {
        // Arrange
        $plan = new SubscriptionPlan();
        $plan->setSlug('premium');
        $plan->setName('Premium DB');
        $plan->setDiggerNotebookLimit(null); // null → fallback

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn($plan);

        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));
        $service = $this->buildSubscriptionService(planRepository: $planRepository);

        // Act
        $limit = $service->getDiggerNotebookLimit($user);

        // Assert — fallback constant for premium = 50
        $this->assertSame(50, $limit);
    }

    // =========================================================================
    // getBlindTestWeeklyLimit
    // =========================================================================

    public function testGetBlindTestWeeklyLimitForFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $limit = $this->subscriptionService->getBlindTestWeeklyLimit($user);

        // Assert
        $this->assertSame(0, $limit);
    }

    public function testGetBlindTestWeeklyLimitForStandardUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $limit = $this->subscriptionService->getBlindTestWeeklyLimit($user);

        // Assert
        $this->assertSame(0, $limit);
    }

    public function testGetBlindTestWeeklyLimitForPremiumUser(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Act
        $limit = $this->subscriptionService->getBlindTestWeeklyLimit($user);

        // Assert
        $this->assertSame(10, $limit);
    }

    public function testGetBlindTestWeeklyLimitFromDbPlanWhenSet(): void
    {
        // Arrange
        $plan = new SubscriptionPlan();
        $plan->setSlug('premium');
        $plan->setName('Premium DB');
        $plan->setBlindTestWeeklyLimit(5);

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn($plan);

        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));
        $service = $this->buildSubscriptionService(planRepository: $planRepository);

        // Act
        $limit = $service->getBlindTestWeeklyLimit($user);

        // Assert
        $this->assertSame(5, $limit);
    }

    // =========================================================================
    // getVotePollWeeklyLimit
    // =========================================================================

    public function testGetVotePollWeeklyLimitForFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $limit = $this->subscriptionService->getVotePollWeeklyLimit($user);

        // Assert
        $this->assertSame(0, $limit);
    }

    public function testGetVotePollWeeklyLimitForStandardUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $limit = $this->subscriptionService->getVotePollWeeklyLimit($user);

        // Assert
        $this->assertSame(0, $limit);
    }

    public function testGetVotePollWeeklyLimitForPremiumUser(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Act
        $limit = $this->subscriptionService->getVotePollWeeklyLimit($user);

        // Assert
        $this->assertSame(10, $limit);
    }

    // =========================================================================
    // getAiMonthlyBudgetCents
    // =========================================================================

    public function testGetAiMonthlyBudgetCentsForFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $budget = $this->subscriptionService->getAiMonthlyBudgetCents($user);

        // Assert
        $this->assertSame(0, $budget);
    }

    public function testGetAiMonthlyBudgetCentsForStandardUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $budget = $this->subscriptionService->getAiMonthlyBudgetCents($user);

        // Assert
        $this->assertSame(0, $budget);
    }

    public function testGetAiMonthlyBudgetCentsForPremiumUser(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Act
        $budget = $this->subscriptionService->getAiMonthlyBudgetCents($user);

        // Assert
        $this->assertSame(100, $budget);
    }

    public function testGetAiMonthlyBudgetCentsFromDbPlanWhenSet(): void
    {
        // Arrange
        $plan = new SubscriptionPlan();
        $plan->setSlug('premium');
        $plan->setName('Premium DB');
        $plan->setAiMonthlyBudgetCents(250);

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn($plan);

        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));
        $service = $this->buildSubscriptionService(planRepository: $planRepository);

        // Act
        $budget = $service->getAiMonthlyBudgetCents($user);

        // Assert
        $this->assertSame(250, $budget);
    }

    // =========================================================================
    // getAiMonthlyCredits
    // =========================================================================

    public function testGetAiMonthlyCreditsForFreeUserIsZero(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $credits = $this->subscriptionService->getAiMonthlyCredits($user);

        // Assert — budget=0 → 0 credits
        $this->assertSame(0, $credits);
    }

    public function testGetAiMonthlyCreditsForPremiumUser(): void
    {
        // Arrange
        // Premium budget = 100 cents, CENTS_PER_CREDIT = 20 → 5 credits
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Act
        $credits = $this->subscriptionService->getAiMonthlyCredits($user);

        // Assert
        $this->assertSame(5, $credits);
    }

    // =========================================================================
    // canAddVinyl
    // =========================================================================

    public function testCanAddVinylForFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Assert — Free users: limit = 50
        $this->assertTrue($this->subscriptionService->canAddVinyl($user, 0));
        $this->assertTrue($this->subscriptionService->canAddVinyl($user, 49));
        $this->assertFalse($this->subscriptionService->canAddVinyl($user, 50));
    }

    public function testCanAddVinylForStandardUserBelowLimit(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Assert — Standard: limit = 250
        $this->assertTrue($this->subscriptionService->canAddVinyl($user, 0));
        $this->assertTrue($this->subscriptionService->canAddVinyl($user, 12));
        $this->assertTrue($this->subscriptionService->canAddVinyl($user, 249));
    }

    public function testCanAddVinylForStandardUserAtLimit(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Assert — At limit (250 vinyls)
        $this->assertFalse($this->subscriptionService->canAddVinyl($user, 250));
        $this->assertFalse($this->subscriptionService->canAddVinyl($user, 251));
    }

    public function testCanAddVinylForPremiumUserHighLimit(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Assert — Premium users: limit = 500
        $this->assertTrue($this->subscriptionService->canAddVinyl($user, 0));
        $this->assertTrue($this->subscriptionService->canAddVinyl($user, 100));
        $this->assertTrue($this->subscriptionService->canAddVinyl($user, 499));
        $this->assertFalse($this->subscriptionService->canAddVinyl($user, 500));
    }

    public function testCanAddVinylWithCustomLimitOverridesTierDefault(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $user->setCustomCollectionLimit(1000);

        // Act & Assert — custom limit is 1000, not the FREE default of 50
        $this->assertTrue($this->subscriptionService->canAddVinyl($user, 999));
        $this->assertFalse($this->subscriptionService->canAddVinyl($user, 1000));
    }

    // =========================================================================
    // canAddToWishlist
    // =========================================================================

    public function testCanAddToWishlistForFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Assert — limit = 5
        $this->assertTrue($this->subscriptionService->canAddToWishlist($user, 0));
        $this->assertTrue($this->subscriptionService->canAddToWishlist($user, 4));
        $this->assertFalse($this->subscriptionService->canAddToWishlist($user, 5));
    }

    public function testCanAddToWishlistForStandardUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Assert — limit = 25
        $this->assertTrue($this->subscriptionService->canAddToWishlist($user, 24));
        $this->assertFalse($this->subscriptionService->canAddToWishlist($user, 25));
    }

    public function testCanAddToWishlistForPremiumUser(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Assert — limit = 500
        $this->assertTrue($this->subscriptionService->canAddToWishlist($user, 499));
        $this->assertFalse($this->subscriptionService->canAddToWishlist($user, 500));
    }

    public function testCanAddToWishlistWithCustomLimit(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $user->setCustomWishlistLimit(50);

        // Act & Assert
        $this->assertTrue($this->subscriptionService->canAddToWishlist($user, 49));
        $this->assertFalse($this->subscriptionService->canAddToWishlist($user, 50));
    }

    // =========================================================================
    // canCreateShareLink
    // =========================================================================

    public function testCanCreateShareLinkForFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Assert — Free users can't create share links (limit = 0)
        $this->assertFalse($this->subscriptionService->canCreateShareLink($user, 0));
    }

    public function testCanCreateShareLinkForStandardUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Assert — Standard: limit = 1
        $this->assertTrue($this->subscriptionService->canCreateShareLink($user, 0));
        $this->assertFalse($this->subscriptionService->canCreateShareLink($user, 1));
    }

    public function testCanCreateShareLinkForPremiumUser(): void
    {
        // Arrange
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        // Assert — Premium users: limit = 20
        $this->assertTrue($this->subscriptionService->canCreateShareLink($user, 0));
        $this->assertTrue($this->subscriptionService->canCreateShareLink($user, 10));
        $this->assertTrue($this->subscriptionService->canCreateShareLink($user, 19));
        $this->assertFalse($this->subscriptionService->canCreateShareLink($user, 20));
    }

    public function testCanCreateShareLinkWithCustomShareLinkLimitOfZeroIsDenied(): void
    {
        // Arrange — even a custom limit of 0 blocks creation
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));
        $user->setCustomShareLinkLimit(0);

        // Act & Assert
        $this->assertFalse($this->subscriptionService->canCreateShareLink($user, 0));
    }

    public function testCanCreateShareLinkWithCustomLimitAllowsBeyondTierDefault(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $user->setCustomShareLinkLimit(5);

        // Act & Assert — custom limit overrides the FREE default of 0
        $this->assertTrue($this->subscriptionService->canCreateShareLink($user, 0));
        $this->assertTrue($this->subscriptionService->canCreateShareLink($user, 4));
        $this->assertFalse($this->subscriptionService->canCreateShareLink($user, 5));
    }

    // =========================================================================
    // canAddRecordShop
    // =========================================================================

    public function testCanAddRecordShopForFreeUserIsDenied(): void
    {
        // Arrange — FREE tier has digger_notebook_limit = 0
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        $recordShopRepository = $this->createMock(RecordShopRepository::class);
        $recordShopRepository->method('countByUser')->willReturn(0);
        $service = $this->buildSubscriptionService(recordShopRepository: $recordShopRepository);

        // Act & Assert
        $this->assertFalse($service->canAddRecordShop($user));
    }

    public function testCanAddRecordShopForStandardUserBelowLimit(): void
    {
        // Arrange — STANDARD tier has digger_notebook_limit = 5
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        $recordShopRepository = $this->createMock(RecordShopRepository::class);
        $recordShopRepository->method('countByUser')->willReturn(4); // 4 < 5

        $service = $this->buildSubscriptionService(recordShopRepository: $recordShopRepository);

        // Act & Assert
        $this->assertTrue($service->canAddRecordShop($user));
    }

    public function testCanAddRecordShopForStandardUserAtLimit(): void
    {
        // Arrange — STANDARD tier: limit = 5, already has 5
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        $recordShopRepository = $this->createMock(RecordShopRepository::class);
        $recordShopRepository->method('countByUser')->willReturn(5); // 5 >= 5

        $service = $this->buildSubscriptionService(recordShopRepository: $recordShopRepository);

        // Act & Assert
        $this->assertFalse($service->canAddRecordShop($user));
    }

    public function testCanAddRecordShopForPremiumUserBelowLimit(): void
    {
        // Arrange — PREMIUM tier: limit = 50
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        $recordShopRepository = $this->createMock(RecordShopRepository::class);
        $recordShopRepository->method('countByUser')->willReturn(10); // 10 < 50

        $service = $this->buildSubscriptionService(recordShopRepository: $recordShopRepository);

        // Act & Assert
        $this->assertTrue($service->canAddRecordShop($user));
    }

    public function testCanAddRecordShopForPremiumUserAtLimit(): void
    {
        // Arrange — PREMIUM tier: limit = 50, already has 50
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        $recordShopRepository = $this->createMock(RecordShopRepository::class);
        $recordShopRepository->method('countByUser')->willReturn(50); // 50 >= 50

        $service = $this->buildSubscriptionService(recordShopRepository: $recordShopRepository);

        // Act & Assert
        $this->assertFalse($service->canAddRecordShop($user));
    }

    // =========================================================================
    // canCreateBlindTest
    // =========================================================================

    public function testCanCreateBlindTestForFreeUserIsDenied(): void
    {
        // Arrange — FREE tier has blind_test_weekly_limit = 0
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        $blindTestCreationLogRepository = $this->createMock(BlindTestCreationLogRepository::class);
        $blindTestCreationLogRepository->method('countByUserSince')->willReturn(0);

        $service = $this->buildSubscriptionService(
            blindTestCreationLogRepository: $blindTestCreationLogRepository,
        );

        // Act & Assert
        $this->assertFalse($service->canCreateBlindTest($user));
    }

    public function testCanCreateBlindTestForStandardUserIsDenied(): void
    {
        // Arrange — STANDARD tier has blind_test_weekly_limit = 0
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        $blindTestCreationLogRepository = $this->createMock(BlindTestCreationLogRepository::class);
        $blindTestCreationLogRepository->method('countByUserSince')->willReturn(0);

        $service = $this->buildSubscriptionService(
            blindTestCreationLogRepository: $blindTestCreationLogRepository,
        );

        // Act & Assert
        $this->assertFalse($service->canCreateBlindTest($user));
    }

    public function testCanCreateBlindTestForPremiumUserBelowWeeklyLimit(): void
    {
        // Arrange — PREMIUM: limit = 10, created 5 this week
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        $blindTestCreationLogRepository = $this->createMock(BlindTestCreationLogRepository::class);
        $blindTestCreationLogRepository->method('countByUserSince')->willReturn(5); // 5 < 10

        $service = $this->buildSubscriptionService(
            blindTestCreationLogRepository: $blindTestCreationLogRepository,
        );

        // Act & Assert
        $this->assertTrue($service->canCreateBlindTest($user));
    }

    public function testCanCreateBlindTestForPremiumUserAtWeeklyLimit(): void
    {
        // Arrange — PREMIUM: limit = 10, already created 10 this week
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        $blindTestCreationLogRepository = $this->createMock(BlindTestCreationLogRepository::class);
        $blindTestCreationLogRepository->method('countByUserSince')->willReturn(10); // 10 >= 10

        $service = $this->buildSubscriptionService(
            blindTestCreationLogRepository: $blindTestCreationLogRepository,
        );

        // Act & Assert
        $this->assertFalse($service->canCreateBlindTest($user));
    }

    // =========================================================================
    // canCreateVotePoll
    // =========================================================================

    public function testCanCreateVotePollForFreeUserIsDenied(): void
    {
        // Arrange — FREE tier has vote_poll_weekly_limit = 0
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        $votePollRepository = $this->createMock(VotePollRepository::class);
        $votePollRepository->method('countByUserSince')->willReturn(0);

        $service = $this->buildSubscriptionService(votePollRepository: $votePollRepository);

        // Act & Assert
        $this->assertFalse($service->canCreateVotePoll($user));
    }

    public function testCanCreateVotePollForStandardUserIsDenied(): void
    {
        // Arrange — STANDARD tier has vote_poll_weekly_limit = 0
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        $votePollRepository = $this->createMock(VotePollRepository::class);
        $votePollRepository->method('countByUserSince')->willReturn(0);

        $service = $this->buildSubscriptionService(votePollRepository: $votePollRepository);

        // Act & Assert
        $this->assertFalse($service->canCreateVotePoll($user));
    }

    public function testCanCreateVotePollForPremiumUserBelowWeeklyLimit(): void
    {
        // Arrange — PREMIUM: limit = 10, created 3 this week
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        $votePollRepository = $this->createMock(VotePollRepository::class);
        $votePollRepository->method('countByUserSince')->willReturn(3); // 3 < 10

        $service = $this->buildSubscriptionService(votePollRepository: $votePollRepository);

        // Act & Assert
        $this->assertTrue($service->canCreateVotePoll($user));
    }

    public function testCanCreateVotePollForPremiumUserAtWeeklyLimit(): void
    {
        // Arrange — PREMIUM: limit = 10, already created 10 this week
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        $votePollRepository = $this->createMock(VotePollRepository::class);
        $votePollRepository->method('countByUserSince')->willReturn(10); // 10 >= 10

        $service = $this->buildSubscriptionService(votePollRepository: $votePollRepository);

        // Act & Assert
        $this->assertFalse($service->canCreateVotePoll($user));
    }

    // =========================================================================
    // canUseAi
    // =========================================================================

    public function testCanUseAiForFreeUserIsDenied(): void
    {
        // Arrange — FREE has ai_chat feature absent and budget = 0
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        $aiUsageLogRepository = $this->createMock(AiUsageLogRepository::class);
        $aiUsageLogRepository->method('countProposalMessagesForUserSince')->willReturn(0);

        $service = $this->buildSubscriptionService(aiUsageLogRepository: $aiUsageLogRepository);

        // Act & Assert
        $this->assertFalse($service->canUseAi($user));
    }

    public function testCanUseAiForStandardUserIsDenied(): void
    {
        // Arrange — STANDARD has ai_chat feature absent and budget = 0
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        $aiUsageLogRepository = $this->createMock(AiUsageLogRepository::class);
        $aiUsageLogRepository->method('countProposalMessagesForUserSince')->willReturn(0);

        $service = $this->buildSubscriptionService(aiUsageLogRepository: $aiUsageLogRepository);

        // Act & Assert
        $this->assertFalse($service->canUseAi($user));
    }

    public function testCanUseAiForPremiumUserWithinMonthlyCredits(): void
    {
        // Arrange — PREMIUM: budget = 100 cents → 5 credits; used 3 messages
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        $aiUsageLogRepository = $this->createMock(AiUsageLogRepository::class);
        $aiUsageLogRepository->method('countProposalMessagesForUserSince')->willReturn(3); // 3 < 5

        $service = $this->buildSubscriptionService(aiUsageLogRepository: $aiUsageLogRepository);

        // Act & Assert
        $this->assertTrue($service->canUseAi($user));
    }

    public function testCanUseAiForPremiumUserAtMonthlyCreditsLimit(): void
    {
        // Arrange — PREMIUM: budget = 100 cents → 5 credits; used 5 messages
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        $aiUsageLogRepository = $this->createMock(AiUsageLogRepository::class);
        $aiUsageLogRepository->method('countProposalMessagesForUserSince')->willReturn(5); // 5 >= 5

        $service = $this->buildSubscriptionService(aiUsageLogRepository: $aiUsageLogRepository);

        // Act & Assert
        $this->assertFalse($service->canUseAi($user));
    }

    public function testCanUseAiForPremiumUserExceedingMonthlyCredits(): void
    {
        // Arrange — PREMIUM: budget = 100 cents → 5 credits; used 10 messages
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('+1 month'));

        $aiUsageLogRepository = $this->createMock(AiUsageLogRepository::class);
        $aiUsageLogRepository->method('countProposalMessagesForUserSince')->willReturn(10); // 10 >= 5

        $service = $this->buildSubscriptionService(aiUsageLogRepository: $aiUsageLogRepository);

        // Act & Assert
        $this->assertFalse($service->canUseAi($user));
    }

    // =========================================================================
    // getAvailableFeatures
    // =========================================================================

    public function testGetAvailableFeaturesForEachTier(): void
    {
        // Arrange & Act
        $freeFeatures = $this->subscriptionService->getAvailableFeatures(SubscriptionTier::FREE);
        $standardFeatures = $this->subscriptionService->getAvailableFeatures(SubscriptionTier::STANDARD);
        $premiumFeatures = $this->subscriptionService->getAvailableFeatures(SubscriptionTier::PREMIUM);

        // Assert — free
        $this->assertContains('scan', $freeFeatures);
        $this->assertContains('view_prices', $freeFeatures);
        $this->assertContains('collection', $freeFeatures);
        $this->assertNotContains('rpm_detection', $freeFeatures);
        $this->assertNotContains('digger_notebook', $freeFeatures);

        // Assert — standard
        $this->assertContains('collection', $standardFeatures);
        $this->assertContains('wishlist', $standardFeatures);
        $this->assertContains('rpm_detection', $standardFeatures);
        $this->assertContains('digger_notebook', $standardFeatures);
        $this->assertContains('financial_analysis_basic', $standardFeatures);
        $this->assertNotContains('financial_analysis_advanced', $standardFeatures);
        $this->assertNotContains('recommendations', $standardFeatures);
        $this->assertNotContains('blind_test', $standardFeatures);

        // Assert — premium
        $this->assertContains('digger_notebook', $premiumFeatures);
        $this->assertContains('recommendations', $premiumFeatures);
        $this->assertContains('maintenance_journal', $premiumFeatures);
        $this->assertContains('blind_test', $premiumFeatures);
        $this->assertContains('community_vote', $premiumFeatures);
        $this->assertContains('ai_chat', $premiumFeatures);
    }

    public function testGetAvailableFeaturesForUserReturnsPlanFeaturesWhenPlanExists(): void
    {
        // Arrange
        $plan = new SubscriptionPlan();
        $plan->setSlug('standard');
        $plan->setName('Pass Mélomane DB');
        $plan->setFeatures(['scan', 'special_db_feature']);

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')->willReturn($plan);

        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);
        $service = $this->buildSubscriptionService(planRepository: $planRepository);

        // Act
        $features = $service->getAvailableFeaturesForUser($user);

        // Assert — DB plan features used
        $this->assertContains('special_db_feature', $features);
        $this->assertNotContains('rpm_detection', $features); // not in DB plan
    }

    public function testGetAvailableFeaturesForUserFallsBackToConstantsWhenNoPlan(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $features = $this->subscriptionService->getAvailableFeaturesForUser($user);

        // Assert — fallback constants used
        $this->assertContains('rpm_detection', $features);
        $this->assertContains('share_limited', $features);
        $this->assertContains('digger_notebook', $features);
        $this->assertNotContains('financial_analysis_advanced', $features);
    }

    // =========================================================================
    // getTierInfo
    // =========================================================================

    public function testGetTierInfoForFreeUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::FREE);

        // Act
        $info = $this->subscriptionService->getTierInfo($user);

        // Assert
        $this->assertSame('free', $info['tier']);
        $this->assertSame('Gratuit', $info['label']);
        $this->assertSame(50, $info['collection_limit']);
        $this->assertSame(5, $info['wishlist_limit']);
        $this->assertSame(0, $info['share_link_limit']);
        $this->assertSame(0, $info['digger_notebook_limit']);
        $this->assertSame(0, $info['blind_test_weekly_limit']);
        $this->assertSame(0, $info['vote_poll_weekly_limit']);
        $this->assertSame(0, $info['ai_monthly_budget_cents']);
        $this->assertSame(0, $info['ai_credits_monthly']);
        $this->assertIsArray($info['features']);
        $this->assertContains('scan', $info['features']);
        $this->assertNull($info['expires_at']);
    }

    public function testGetTierInfoForStandardUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        // Act
        $info = $this->subscriptionService->getTierInfo($user);

        // Assert
        $this->assertSame('standard', $info['tier']);
        $this->assertSame('Pass Mélomane', $info['label']);
        $this->assertSame(250, $info['collection_limit']);
        $this->assertSame(1, $info['share_link_limit']);
        $this->assertIsArray($info['features']);
        $this->assertContains('collection', $info['features']);
        $this->assertContains('digger_notebook', $info['features']);
    }

    public function testGetTierInfoForPremiumUser(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::PREMIUM);
        $expiresAt = new DateTimeImmutable('+1 month');
        $user->setSubscriptionExpiresAt($expiresAt);

        // Act
        $info = $this->subscriptionService->getTierInfo($user);

        // Assert
        $this->assertSame('premium', $info['tier']);
        $this->assertSame('Pass Passionné', $info['label']);
        $this->assertSame(500, $info['collection_limit']);
        $this->assertSame(20, $info['share_link_limit']);
        $this->assertIsArray($info['features']);
        $this->assertContains('digger_notebook', $info['features']);
        $this->assertSame($expiresAt->format('c'), $info['expires_at']);
    }

    public function testGetTierInfoContainsCurrentCountFields(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::STANDARD);

        $this->vinylRepository->method('countByUserAndStatus')->willReturn(7);
        $this->shareLinkRepository->method('countByUser')->willReturn(1);

        // Act
        $info = $this->subscriptionService->getTierInfo($user);

        // Assert — current count fields are present
        $this->assertArrayHasKey('current_collection_count', $info);
        $this->assertArrayHasKey('current_wishlist_count', $info);
        $this->assertArrayHasKey('current_share_link_count', $info);
        $this->assertArrayHasKey('current_record_shop_count', $info);
        $this->assertArrayHasKey('current_blind_test_week_count', $info);
        $this->assertArrayHasKey('current_vote_poll_week_count', $info);
        $this->assertArrayHasKey('current_ai_usage_cents', $info);
        $this->assertArrayHasKey('current_ai_credits_used', $info);
    }

    public function testGetTierInfoUsesCustomSubscriptionLabelWhenSet(): void
    {
        // Arrange
        $user = $this->createUserWithTier(SubscriptionTier::PREMIUM);
        $user->setSubscriptionExpiresAt(new DateTimeImmutable('+1 month'));
        $user->setCustomSubscriptionLabel('VIP Collector');

        // Act
        $info = $this->subscriptionService->getTierInfo($user);

        // Assert — custom label overrides tier label
        $this->assertSame('VIP Collector', $info['label']);
    }

    // =========================================================================
    // Edge case: custom raw tier slug (plan exists in DB but not in enum)
    // =========================================================================

    public function testGetTierInfoWithCustomRawTierSlugFallsBackToDbPlan(): void
    {
        // Arrange — user with a custom slug that is not a standard enum value
        $plan = new SubscriptionPlan();
        $plan->setSlug('vip_custom');
        $plan->setName('VIP Custom');
        $plan->setCollectionLimit(999);
        $plan->setShareLinkLimit(100);
        $plan->setFeatures(['scan', 'collection', 'custom_vip_feature']);

        $planRepository = $this->createMock(SubscriptionPlanRepository::class);
        $planRepository->method('findBySlug')
            ->with('vip_custom')
            ->willReturn($plan);

        $user = new User();
        $user->setEmail('vip@example.com');
        $user->setPassword('password');
        // setSubscriptionTierRaw allows storing a slug not in the enum
        $user->setSubscriptionTierRaw('vip_custom');

        $service = $this->buildSubscriptionService(planRepository: $planRepository);

        // Act
        $collectionLimit = $service->getCollectionLimit($user);
        $shareLinkLimit = $service->getShareLinkLimit($user);
        $features = $service->getAvailableFeaturesForUser($user);

        // Assert — DB plan values used
        $this->assertSame(999, $collectionLimit);
        $this->assertSame(100, $shareLinkLimit);
        $this->assertContains('custom_vip_feature', $features);
    }

    // =========================================================================
    // Edge case: upgrade scenario (tier change)
    // =========================================================================

    public function testUpgradeFromFreeToPremiumGrantsHigherLimits(): void
    {
        // Arrange — simulate upgrade: user was FREE, now becomes PREMIUM
        $user = $this->createUserWithTier(SubscriptionTier::FREE);
        $freeLimitBefore = $this->subscriptionService->getCollectionLimit($user);

        // Act — simulate upgrade
        $user->setSubscriptionTier(SubscriptionTier::PREMIUM);
        $user->setSubscriptionExpiresAt(new DateTimeImmutable('+1 month'));
        $premiumLimitAfter = $this->subscriptionService->getCollectionLimit($user);

        // Assert
        $this->assertSame(50, $freeLimitBefore);
        $this->assertSame(500, $premiumLimitAfter);
        $this->assertGreaterThan($freeLimitBefore, $premiumLimitAfter);
    }

    public function testDowngradeFromPremiumToStandardOnExpiryReducesLimits(): void
    {
        // Arrange — premium user whose subscription just expired
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('-1 second'));

        // Act
        $tier = $this->subscriptionService->getUserTier($user);
        $collectionLimit = $this->subscriptionService->getCollectionLimit($user);
        $shareLinkLimit = $this->subscriptionService->getShareLinkLimit($user);

        // Assert — degraded to STANDARD values
        $this->assertSame(SubscriptionTier::STANDARD, $tier);
        $this->assertSame(250, $collectionLimit);
        $this->assertSame(1, $shareLinkLimit);
    }

    public function testPremiumFeaturesBecomePremiumOnlyAfterExpiry(): void
    {
        // Arrange — expired premium user cannot access premium-only features
        $user = $this->createPremiumUserWithExpiry(new DateTimeImmutable('-1 hour'));

        // Act & Assert
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'ai_chat'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'blind_test'));
        $this->assertFalse($this->subscriptionService->canAccessFeature($user, 'recommendations'));
        // But STANDARD features are still available
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'scan'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'rpm_detection'));
        $this->assertTrue($this->subscriptionService->canAccessFeature($user, 'digger_notebook'));
    }
}
