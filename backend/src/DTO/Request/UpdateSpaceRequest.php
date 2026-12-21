<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class UpdateSpaceRequest
{
    public function __construct(
        #[Assert\Length(max: 100)]
        public readonly ?string $name = null,

        #[Assert\Length(max: 7)]
        public readonly ?string $color = null,

        public readonly ?int $sortOrder = null,
    ) {
    }
}
