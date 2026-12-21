<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\ShopVisit;
use DateTimeInterface;

final readonly class ShopVisitResponse
{
    public function __construct(
        public int $id,
        public string $visitedAt,
        public ?string $notes,
        public ?array $purchases,
        public ?int $rating,
        public string $createdAt,
    ) {
    }

    public static function fromEntity(ShopVisit $visit): self
    {
        return new self(
            id: $visit->getId(),
            visitedAt: $visit->getVisitedAt()->format(DateTimeInterface::ATOM),
            notes: $visit->getNotes(),
            purchases: $visit->getPurchases(),
            rating: $visit->getRating(),
            createdAt: $visit->getCreatedAt()->format(DateTimeInterface::ATOM),
        );
    }
}
