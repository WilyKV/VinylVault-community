<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\CollectionSpace;

final class SpaceResponse
{
    public function __construct(
        public readonly int $id,
        public readonly string $name,
        public readonly ?string $color,
        public readonly int $sortOrder,
        public readonly int $vinylCount,
        public readonly string $createdAt,
    ) {
    }

    public static function fromEntity(CollectionSpace $space): self
    {
        return new self(
            id: $space->getId(),
            name: $space->getName(),
            color: $space->getColor(),
            sortOrder: $space->getSortOrder(),
            vinylCount: $space->getVinylCount(),
            createdAt: $space->getCreatedAt()->format('c'),
        );
    }
}
