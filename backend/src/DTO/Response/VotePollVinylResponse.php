<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\VotePollVinyl;

final class VotePollVinylResponse
{
    public function __construct(
        public readonly int $id,
        public readonly VinylResponse $vinyl,
        public readonly int $sortOrder,
        public readonly int $voteCount,
    ) {
    }

    public static function fromEntity(VotePollVinyl $pollVinyl, int $voteCount = 0): self
    {
        return new self(
            id: $pollVinyl->getId() ?? 0,
            vinyl: VinylResponse::fromEntity($pollVinyl->getVinyl()),
            sortOrder: $pollVinyl->getSortOrder(),
            voteCount: $voteCount,
        );
    }
}
