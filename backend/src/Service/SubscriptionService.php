<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\User;
use App\Enum\SubscriptionTier;
use App\Service\Subscription\PlanResolverService;
use App\Service\Subscription\Quota\AiQuotaChecker;
use App\Service\Subscription\Quota\BlindTestQuotaChecker;
use App\Service\Subscription\Quota\CollectionQuotaChecker;
use App\Service\Subscription\Quota\DiggerQuotaChecker;
use App\Service\Subscription\Quota\ShareLinkQuotaChecker;
use App\Service\Subscription\Quota\VotePollQuotaChecker;
use App\Service\Subscription\Quota\WishlistQuotaChecker;
use DateTimeInterface;

/**
 * Facade for subscription and feature gating.
 * Delegates to PlanResolverService and specialized QuotaCheckers.
 */
class SubscriptionService
{
    private const FEATURES = [
        'free' => [
            'scan',
            'view_prices',
            'collection',
            'wishlist',
        ],
        'standard' => [
            'scan',
            'view_prices',
            'collection',
            'wishlist',
            'rpm_detection',
            'share_limited',
            'digger_notebook',
            'financial_analysis_basic',
        ],
        'premium' => [
            'scan',
            'view_prices',
            'collection',
            'wishlist',
            'rpm_detection',
            'share',
            'digger_notebook',
            'financial_analysis_basic',
            'financial_analysis_advanced',
            'maintenance_journal',
            'personal_page',
            'recommendations',
            'blind_test',
            'community_vote',
            'ai_chat',
            'social_share',
        ],
    ];

    public function __construct(
        private readonly PlanResolverService $planResolver,
        private readonly CollectionQuotaChecker $collectionChecker,
        private readonly WishlistQuotaChecker $wishlistChecker,
        private readonly ShareLinkQuotaChecker $shareLinkChecker,
        private readonly DiggerQuotaChecker $diggerChecker,
        private readonly BlindTestQuotaChecker $blindTestChecker,
        private readonly VotePollQuotaChecker $votePollChecker,
        private readonly AiQuotaChecker $aiChecker,
    ) {
    }

    public function getUserTier(User $user): SubscriptionTier
    {
        return $this->planResolver->getUserTier($user);
    }

    public function canAccessFeature(User $user, string $feature): bool
    {
        $plan = $this->planResolver->resolveUserPlan($user);
        if (null !== $plan && !empty($plan->getFeatures())) {
            return \in_array($feature, $plan->getFeatures(), true);
        }

        $tier = $this->getUserTier($user);

        return \in_array($feature, self::FEATURES[$tier->value] ?? [], true);
    }

    public function getCollectionLimit(User $user): ?int
    {
        return $this->collectionChecker->getLimit($user);
    }

    public function getWishlistLimit(User $user): ?int
    {
        return $this->wishlistChecker->getLimit($user);
    }

    public function getShareLinkLimit(User $user): ?int
    {
        return $this->shareLinkChecker->getLimit($user);
    }

    public function getDiggerNotebookLimit(User $user): ?int
    {
        return $this->diggerChecker->getLimit($user);
    }

    public function getBlindTestWeeklyLimit(User $user): ?int
    {
        return $this->blindTestChecker->getLimit($user);
    }

    public function getVotePollWeeklyLimit(User $user): ?int
    {
        return $this->votePollChecker->getLimit($user);
    }

    public function getAiMonthlyBudgetCents(User $user): ?int
    {
        return $this->aiChecker->getMonthlyBudgetCents($user);
    }

    public function getAiMonthlyCredits(User $user): ?int
    {
        return AiUsageTrackingService::centsToCredits($this->getAiMonthlyBudgetCents($user));
    }

    public function canAddRecordShop(User $user): bool
    {
        return $this->diggerChecker->canPerform($user);
    }

    public function canCreateBlindTest(User $user): bool
    {
        return $this->blindTestChecker->canPerform($user);
    }

    public function canCreateVotePoll(User $user): bool
    {
        return $this->votePollChecker->canPerform($user);
    }

    public function canUseAi(User $user): bool
    {
        return $this->aiChecker->canPerform($user);
    }

    public function canAddVinyl(User $user, int $currentCount): bool
    {
        $limit = $this->getCollectionLimit($user);
        if (null === $limit) {
            return true;
        }

        return $currentCount < $limit;
    }

    public function canAddToWishlist(User $user, int $currentCount): bool
    {
        $limit = $this->getWishlistLimit($user);
        if (null === $limit) {
            return true;
        }

        return $currentCount < $limit;
    }

    public function canCreateShareLink(User $user, int $currentCount): bool
    {
        $limit = $this->getShareLinkLimit($user);
        if (0 === $limit) {
            return false;
        }
        if (null === $limit) {
            return true;
        }

        return $currentCount < $limit;
    }

    public function getAvailableFeatures(SubscriptionTier $tier): array
    {
        $plan = $this->planResolver->findPlan($tier->value);

        if (null !== $plan && !empty($plan->getFeatures())) {
            return $plan->getFeatures();
        }

        return self::FEATURES[$tier->value] ?? [];
    }

    public function getAvailableFeaturesForUser(User $user): array
    {
        $plan = $this->planResolver->resolveUserPlan($user);
        if (null !== $plan && !empty($plan->getFeatures())) {
            return $plan->getFeatures();
        }

        $tier = $this->getUserTier($user);

        return self::FEATURES[$tier->value] ?? [];
    }

    public function getTierInfo(User $user): array
    {
        $tier = $this->getUserTier($user);
        $rawSlug = $this->planResolver->getEffectivePlanSlug($user);
        $plan = $this->planResolver->findPlan($rawSlug);
        $sharedLimits = $this->planResolver->usesSharedLimits();
        $label = $sharedLimits ? 'Membre' : ($user->getCustomSubscriptionLabel() ?? $plan?->getName() ?? $tier->getLabel());

        $budgetCents = $this->getAiMonthlyBudgetCents($user);

        return [
            'tier' => $rawSlug,
            'label' => $label,
            'description' => $sharedLimits ? 'Accès sur invitation' : $tier->getDescription(),
            'collection_limit' => $this->getCollectionLimit($user),
            'wishlist_limit' => $this->getWishlistLimit($user),
            'share_link_limit' => $this->getShareLinkLimit($user),
            'digger_notebook_limit' => $this->getDiggerNotebookLimit($user),
            'blind_test_weekly_limit' => $this->getBlindTestWeeklyLimit($user),
            'vote_poll_weekly_limit' => $this->getVotePollWeeklyLimit($user),
            'ai_monthly_budget_cents' => $budgetCents,
            'ai_credits_monthly' => AiUsageTrackingService::centsToCredits($budgetCents),
            'current_collection_count' => $this->collectionChecker->getCurrentUsage($user),
            'current_wishlist_count' => $this->wishlistChecker->getCurrentUsage($user),
            'current_share_link_count' => $this->shareLinkChecker->getCurrentUsage($user),
            'current_record_shop_count' => $this->diggerChecker->getCurrentUsage($user),
            'current_blind_test_week_count' => $this->blindTestChecker->getCurrentUsage($user),
            'current_vote_poll_week_count' => $this->votePollChecker->getCurrentUsage($user),
            'current_ai_usage_cents' => $this->aiChecker->getCurrentUsageCents($user),
            'current_ai_credits_used' => $this->aiChecker->getCurrentUsageMessages($user),
            'features' => $this->getAvailableFeaturesForUser($user),
            'expires_at' => $sharedLimits ? null : $user->getSubscriptionExpiresAt()?->format('c'),
            'grandfathered_until' => $sharedLimits ? null : $user->getGrandfatheredUntil()?->format(DateTimeInterface::ATOM),
        ];
    }
}
