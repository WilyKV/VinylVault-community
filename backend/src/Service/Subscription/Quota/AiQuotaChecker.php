<?php

declare(strict_types=1);

namespace App\Service\Subscription\Quota;

use App\Entity\User;
use App\Repository\AiUsageLogRepository;
use App\Service\AiUsageTrackingService;
use App\Service\Subscription\PlanResolverService;
use App\Service\Subscription\QuotaCheckerInterface;
use DateTimeImmutable;

class AiQuotaChecker implements QuotaCheckerInterface
{
    private const BUDGET_CENTS = ['free' => 0, 'standard' => 0, 'premium' => 100];

    public function __construct(
        private readonly PlanResolverService $planResolver,
        private readonly AiUsageLogRepository $aiUsageLogRepository,
    ) {
    }

    public function getType(): string
    {
        return 'ai';
    }

    public function getLimit(User $user): ?int
    {
        $budgetCents = $this->getMonthlyBudgetCents($user);

        return AiUsageTrackingService::centsToCredits($budgetCents);
    }

    public function getMonthlyBudgetCents(User $user): ?int
    {
        $plan = $this->planResolver->resolveUserPlan($user);
        if (null !== $plan && null !== $plan->getAiMonthlyBudgetCents()) {
            return $plan->getAiMonthlyBudgetCents();
        }

        $tier = $this->planResolver->getUserTier($user);

        return self::BUDGET_CENTS[$tier->value] ?? null;
    }

    public function getCurrentUsage(User $user): int
    {
        $firstOfMonth = new DateTimeImmutable('first day of this month midnight');

        return $this->aiUsageLogRepository->countProposalMessagesForUserSince($user, $firstOfMonth);
    }

    public function getCurrentUsageCents(User $user): int
    {
        $firstOfMonth = new DateTimeImmutable('first day of this month midnight');

        return $this->aiUsageLogRepository->sumCostCentsForUserSince($user, $firstOfMonth);
    }

    public function getCurrentUsageMessages(User $user): int
    {
        $firstOfMonth = new DateTimeImmutable('first day of this month midnight');

        return $this->aiUsageLogRepository->countMessagesForUserSince($user, $firstOfMonth);
    }

    public function canPerform(User $user): bool
    {
        $credits = $this->getLimit($user);
        if (null === $credits || 0 === $credits) {
            return false;
        }

        return $this->getCurrentUsage($user) < $credits;
    }
}
