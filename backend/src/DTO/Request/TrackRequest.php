<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class TrackRequest
{
    public function __construct(
        #[Assert\NotBlank(message: 'Track position is required')]
        #[Assert\Length(max: 20)]
        public readonly string $position,

        #[Assert\NotBlank(message: 'Track title is required')]
        #[Assert\Length(max: 255)]
        public readonly string $title,

        #[Assert\Length(max: 20)]
        public readonly ?string $duration = null,
    ) {
    }
}
