<?php

declare(strict_types=1);

namespace App\Service\Subscription\Quota;

use App\Entity\User;
use App\Repository\RecordShopRepository;
use App\Service\Subscription\PlanResolverService;
use App\Service\Subscription\QuotaCheckerInterface;

class DiggerQuotaChecker implements QuotaCheckerInterface
{
    private const LIMITS = ['free' => 0, 'standard' => 5, 'premium' => 50];

    public function __construct(
        private readonly PlanResolverService $planResolver,
        private readonly RecordShopRepository $recordShopRepository,
    ) {
    }

    public function getType(): string
    {
        return 'digger_notebook';
    }

    public function getLimit(User $user): ?int
    {
        $plan = $this->planResolver->resolveUserPlan($user);
        if (null !== $plan && null !== $plan->getDiggerNotebookLimit()) {
            return $plan->getDiggerNotebookLimit();
        }

        $tier = $this->planResolver->getUserTier($user);

        return self::LIMITS[$tier->value] ?? null;
    }

    public function getCurrentUsage(User $user): int
    {
        return $this->recordShopRepository->countByUser($user);
    }

    public function canPerform(User $user): bool
    {
        $limit = $this->getLimit($user);
        if (null === $limit) {
            return true;
        }
        if (0 === $limit) {
            return false;
        }

        return $this->getCurrentUsage($user) < $limit;
    }
}
