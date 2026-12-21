<?php

declare(strict_types=1);

namespace App\Service\Subscription\Quota;

use App\Entity\User;
use App\Repository\BlindTestCreationLogRepository;
use App\Service\Subscription\PlanResolverService;
use App\Service\Subscription\QuotaCheckerInterface;
use DateTimeImmutable;

class BlindTestQuotaChecker implements QuotaCheckerInterface
{
    private const LIMITS = ['free' => 0, 'standard' => 0, 'premium' => 10];

    public function __construct(
        private readonly PlanResolverService $planResolver,
        private readonly BlindTestCreationLogRepository $blindTestCreationLogRepository,
    ) {
    }

    public function getType(): string
    {
        return 'blind_test';
    }

    public function getLimit(User $user): ?int
    {
        $plan = $this->planResolver->resolveUserPlan($user);
        if (null !== $plan && null !== $plan->getBlindTestWeeklyLimit()) {
            return $plan->getBlindTestWeeklyLimit();
        }

        $tier = $this->planResolver->getUserTier($user);

        return self::LIMITS[$tier->value] ?? null;
    }

    public function getCurrentUsage(User $user): int
    {
        $mondayThisWeek = new DateTimeImmutable('monday this week midnight');

        return $this->blindTestCreationLogRepository->countByUserSince($user, $mondayThisWeek);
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
