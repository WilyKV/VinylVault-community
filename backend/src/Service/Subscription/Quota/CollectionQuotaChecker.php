<?php

declare(strict_types=1);

namespace App\Service\Subscription\Quota;

use App\Entity\User;
use App\Enum\RecordStatus;
use App\Repository\VinylRepository;
use App\Service\Subscription\PlanResolverService;
use App\Service\Subscription\QuotaCheckerInterface;

class CollectionQuotaChecker implements QuotaCheckerInterface
{
    private const LIMITS = ['free' => 50, 'standard' => 250, 'premium' => 500];

    public function __construct(
        private readonly PlanResolverService $planResolver,
        private readonly VinylRepository $vinylRepository,
    ) {
    }

    public function getType(): string
    {
        return 'collection';
    }

    public function getLimit(User $user): ?int
    {
        $customLimit = $this->planResolver->usesSharedLimits() ? null : $user->getCustomCollectionLimit();
        if (null !== $customLimit) {
            return $customLimit;
        }

        $plan = $this->planResolver->resolveUserPlan($user);
        if (null !== $plan) {
            return $plan->getCollectionLimit();
        }

        $tier = $this->planResolver->getUserTier($user);

        return self::LIMITS[$tier->value] ?? 5;
    }

    public function getCurrentUsage(User $user): int
    {
        return $this->vinylRepository->countByUserAndStatus($user, RecordStatus::OWNED);
    }

    public function canPerform(User $user): bool
    {
        $limit = $this->getLimit($user);
        if (null === $limit) {
            return true;
        }

        return $this->getCurrentUsage($user) < $limit;
    }
}
