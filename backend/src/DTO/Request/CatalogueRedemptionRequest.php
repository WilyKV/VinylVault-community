<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class CatalogueRedemptionRequest
{
    public function __construct(
        #[Assert\Choice(['standard', 'premium'])]
        public string $plan,
        #[Assert\Positive]
        public int $months,
        #[Assert\Uuid]
        public string $requestId,
    ) {
    }
}
