<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\SubscriptionPlan;
use App\Service\AiUsageTrackingService;

final class PublicSubscriptionPlanResponse
{
    public function __construct(
        public readonly string $slug,
        public readonly string $name,
        public readonly ?string $description,
        public readonly ?float $price,
        public readonly ?string $color,
        public readonly int $sortOrder,
        public readonly int $collectionLimit,
        public readonly int $wishlistLimit,
        public readonly int $shareLinkLimit,
        public readonly ?int $diggerNotebookLimit,
        public readonly ?int $blindTestWeeklyLimit,
        public readonly ?int $votePollWeeklyLimit,
        public readonly ?int $aiMonthlyBudgetCents,
        public readonly ?int $aiCreditsMonthly,
        public readonly array $features,
    ) {
    }

    public static function fromEntity(SubscriptionPlan $plan, bool $blindTestEnabled): self
    {
        return new self(
            slug: $plan->getSlug(),
            name: $plan->getName(),
            description: $plan->getDescription(),
            price: null !== $plan->getPrice() ? (float) $plan->getPrice() : null,
            color: $plan->getColor(),
            sortOrder: $plan->getSortOrder(),
            collectionLimit: $plan->getCollectionLimit(),
            wishlistLimit: $plan->getWishlistLimit(),
            shareLinkLimit: $plan->getShareLinkLimit(),
            diggerNotebookLimit: $plan->getDiggerNotebookLimit(),
            blindTestWeeklyLimit: $blindTestEnabled ? $plan->getBlindTestWeeklyLimit() : 0,
            votePollWeeklyLimit: $plan->getVotePollWeeklyLimit(),
            aiMonthlyBudgetCents: $plan->getAiMonthlyBudgetCents(),
            aiCreditsMonthly: AiUsageTrackingService::centsToCredits($plan->getAiMonthlyBudgetCents()),
            features: $blindTestEnabled ? $plan->getFeatures() : array_values(array_diff($plan->getFeatures(), ['blind_test'])),
        );
    }
}
