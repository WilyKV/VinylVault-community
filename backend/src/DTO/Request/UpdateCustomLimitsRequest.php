<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class UpdateCustomLimitsRequest
{
    public function __construct(
        #[Assert\Type('integer')]
        #[Assert\PositiveOrZero]
        public ?int $collectionLimit = null,

        #[Assert\Type('integer')]
        #[Assert\PositiveOrZero]
        public ?int $wishlistLimit = null,

        #[Assert\Type('integer')]
        #[Assert\PositiveOrZero]
        public ?int $shareLinkLimit = null,
    ) {
    }
}
