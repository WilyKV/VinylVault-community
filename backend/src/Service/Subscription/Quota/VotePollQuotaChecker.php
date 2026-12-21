<?php

declare(strict_types=1);

namespace App\Service\Subscription\Quota;

use App\Entity\User;
use App\Repository\VotePollRepository;
use App\Service\Subscription\PlanResolverService;
use App\Service\Subscription\QuotaCheckerInterface;
use DateTimeImmutable;

class VotePollQuotaChecker implements QuotaCheckerInterface
{
    private const LIMITS = ['free' => 0, 'standard' => 0, 'premium' => 10];

    public function __construct(
        private readonly PlanResolverService $planResolver,
        private readonly VotePollRepository $votePollRepository,
    ) {
    }

    public function getType(): string
    {
        return 'vote_poll';
    }

    public function getLimit(User $user): ?int
    {
        $plan = $this->planResolver->resolveUserPlan($user);
        if (null !== $plan && null !== $plan->getVotePollWeeklyLimit()) {
            return $plan->getVotePollWeeklyLimit();
        }

        $tier = $this->planResolver->getUserTier($user);

        return self::LIMITS[$tier->value] ?? null;
    }

    public function getCurrentUsage(User $user): int
    {
        $mondayThisWeek = new DateTimeImmutable('monday this week midnight');

        return $this->votePollRepository->countByUserSince($user, $mondayThisWeek);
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
