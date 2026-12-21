<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class CreateShopVisitRequest
{
    public function __construct(
        #[Assert\DateTime]
        public ?string $visitedAt = null,

        #[Assert\Length(max: 5000)]
        public ?string $notes = null,

        #[Assert\Type('array')]
        public ?array $purchases = null,

        #[Assert\Range(min: 1, max: 5)]
        public ?int $rating = null,
    ) {
    }
}
