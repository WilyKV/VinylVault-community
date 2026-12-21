<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class CreateShareLinkRequest
{
    public function __construct(
        #[Assert\Choice(choices: ['PERMANENT', 'TEMPORARY'], message: 'Type must be PERMANENT or TEMPORARY')]
        public readonly string $type = 'TEMPORARY',

        #[Assert\Choice(choices: ['COLLECTION', 'WISHLIST', 'ALL'], message: 'Scope must be COLLECTION, WISHLIST or ALL')]
        public readonly string $scope = 'ALL',

        #[Assert\Positive(message: 'Expiration time must be positive')]
        public readonly ?int $expiresIn = null,
    ) {
    }
}
