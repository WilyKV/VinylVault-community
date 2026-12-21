<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class MoveVinylRequest
{
    public function __construct(
        public readonly ?int $spaceId = null,

        #[Assert\PositiveOrZero]
        public readonly ?int $position = null,
    ) {
    }
}
