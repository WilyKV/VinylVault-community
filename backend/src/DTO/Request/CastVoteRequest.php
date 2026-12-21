<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class CastVoteRequest
{
    #[Assert\NotBlank]
    #[Assert\Positive]
    public int $vinylId;

    #[Assert\NotBlank(message: 'Fingerprint requis')]
    #[Assert\Length(min: 32, max: 128)]
    public string $fingerprint;
}
