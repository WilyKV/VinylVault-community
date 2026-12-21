<?php

declare(strict_types=1);

namespace App\Service\Subscription\Quota;

use App\Entity\User;
use App\Repository\ShareLinkRepository;
use App\Service\Subscription\PlanResolverService;
use App\Service\Subscription\QuotaCheckerInterface;

class ShareLinkQuotaChecker implements QuotaCheckerInterface
{
    private const LIMITS = ['free' => 0, 'standard' => 1, 'premium' => 20];

    public function __construct(
        private readonly PlanResolverService $planResolver,
        private readonly ShareLinkRepository $shareLinkRepository,
    ) {
    }

    public function getType(): string
    {
        return 'share_link';
    }

    public function getLimit(User $user): ?int
    {
        $customLimit = $this->planResolver->usesSharedLimits() ? null : $user->getCustomShareLinkLimit();
        if (null !== $customLimit) {
            return $customLimit;
        }

        $plan = $this->planResolver->resolveUserPlan($user);
        if (null !== $plan) {
            return $plan->getShareLinkLimit();
        }

        $tier = $this->planResolver->getUserTier($user);

        return self::LIMITS[$tier->value] ?? 0;
    }

    public function getCurrentUsage(User $user): int
    {
        return $this->shareLinkRepository->countByUser($user);
    }

    public function canPerform(User $user): bool
    {
        $limit = $this->getLimit($user);
        if (0 === $limit) {
            return false;
        }
        if (null === $limit) {
            return true;
        }

        return $this->getCurrentUsage($user) < $limit;
    }
}
