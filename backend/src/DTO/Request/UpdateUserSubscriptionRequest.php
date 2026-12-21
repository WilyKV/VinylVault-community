<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class UpdateUserSubscriptionRequest
{
    public function __construct(
        #[Assert\NotBlank(message: 'Tier is required')]
        public string $tier,

        #[Assert\Type('string')]
        public ?string $customLabel = null,
    ) {
    }
}
