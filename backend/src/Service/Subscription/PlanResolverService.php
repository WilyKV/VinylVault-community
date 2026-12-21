<?php

declare(strict_types=1);

namespace App\Service\Subscription;

use App\Entity\SubscriptionPlan;
use App\Entity\User;
use App\Enum\SubscriptionTier;
use App\Repository\SubscriptionPlanRepository;
use App\Service\InstanceAccess;
use DateTimeImmutable;

class PlanResolverService
{
    private bool $planTableAvailable = true;

    public function __construct(
        private readonly SubscriptionPlanRepository $planRepository,
        private readonly ?CatalogueWallet $catalogueWallet = null,
        private readonly ?InstanceAccess $instanceAccess = null,
    ) {
    }

    public function getUserTier(User $user): SubscriptionTier
    {
        if ($this->usesSharedLimits()) {
            return SubscriptionTier::PREMIUM;
        }

        $tier = $user->getSubscriptionTier();

        if (SubscriptionTier::PREMIUM === $tier && $this->isExpiredPremium($user)) {
            return SubscriptionTier::STANDARD;
        }

        if ('free' === $user->getSubscriptionTierRaw() && null !== ($pass = $this->catalogueWallet?->activePlan($user))) {
            return $pass;
        }

        if (SubscriptionTier::FREE === $tier && $this->hasTemporaryStandardAccess($user)) {
            return SubscriptionTier::STANDARD;
        }

        return $tier;
    }

    public function getEffectivePlanSlug(User $user): string
    {
        if ($this->usesSharedLimits()) {
            return SubscriptionTier::PREMIUM->value;
        }

        $rawTier = $user->getSubscriptionTierRaw();

        if ('premium' === $rawTier && $this->isExpiredPremium($user)) {
            return 'standard';
        }

        if ('free' === $rawTier) {
            return $this->getUserTier($user)->value;
        }

        return $rawTier;
    }

    public function usesSharedLimits(): bool
    {
        return $this->instanceAccess?->isRestricted() ?? false;
    }

    private function isExpiredPremium(User $user): bool
    {
        $expiresAt = $user->getSubscriptionExpiresAt();

        return null !== $expiresAt && $expiresAt < new DateTimeImmutable();
    }

    private function hasTemporaryStandardAccess(User $user): bool
    {
        $now = new DateTimeImmutable();
        $until = $user->getGrandfatheredUntil();
        $reward = $user->getCatalogueRewardUntil();

        return (null !== $until && $until > $now) || (null !== $reward && $reward > $now);
    }

    public function resolveUserPlan(User $user): ?SubscriptionPlan
    {
        $slug = $this->getEffectivePlanSlug($user);

        return $this->findPlan($slug);
    }

    public function findPlan(string $slug): ?SubscriptionPlan
    {
        if (!$this->planTableAvailable) {
            return null;
        }

        try {
            return $this->planRepository->findBySlug($slug);
        } catch (\Doctrine\DBAL\Exception\TableNotFoundException) {
            $this->planTableAvailable = false;

            return null;
        }
    }
}
