<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\SubscriptionPlan;
use App\Service\AiUsageTrackingService;

final class SubscriptionPlanResponse
{
    public function __construct(
        public readonly int $id,
        public readonly string $slug,
        public readonly string $name,
        public readonly ?string $description,
        public readonly int $collectionLimit,
        public readonly int $wishlistLimit,
        public readonly int $shareLinkLimit,
        public readonly array $features,
        public readonly ?string $stripePriceId,
        public readonly bool $isPublic,
        public readonly bool $isActive,
        public readonly ?float $price,
        public readonly int $sortOrder,
        public readonly ?string $color,
        public readonly ?int $diggerNotebookLimit,
        public readonly ?int $blindTestWeeklyLimit,
        public readonly ?int $votePollWeeklyLimit,
        public readonly ?int $aiMonthlyBudgetCents,
        public readonly ?int $aiCreditsMonthly,
        public readonly string $createdAt,
    ) {
    }

    public static function fromEntity(SubscriptionPlan $plan): self
    {
        return new self(
            id: $plan->getId(),
            slug: $plan->getSlug(),
            name: $plan->getName(),
            description: $plan->getDescription(),
            collectionLimit: $plan->getCollectionLimit(),
            wishlistLimit: $plan->getWishlistLimit(),
            shareLinkLimit: $plan->getShareLinkLimit(),
            features: $plan->getFeatures(),
            stripePriceId: $plan->getStripePriceId(),
            isPublic: $plan->isPublic(),
            isActive: $plan->isActive(),
            price: null !== $plan->getPrice() ? (float) $plan->getPrice() : null,
            sortOrder: $plan->getSortOrder(),
            color: $plan->getColor(),
            diggerNotebookLimit: $plan->getDiggerNotebookLimit(),
            blindTestWeeklyLimit: $plan->getBlindTestWeeklyLimit(),
            votePollWeeklyLimit: $plan->getVotePollWeeklyLimit(),
            aiMonthlyBudgetCents: $plan->getAiMonthlyBudgetCents(),
            aiCreditsMonthly: AiUsageTrackingService::centsToCredits($plan->getAiMonthlyBudgetCents()),
            createdAt: $plan->getCreatedAt()->format('c'),
        );
    }
}
