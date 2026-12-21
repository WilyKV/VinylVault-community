<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class ReactionRequest
{
    #[Assert\NotBlank]
    public string $teamName;

    #[Assert\NotBlank]
    public string $playerName;

    #[Assert\NotBlank]
    #[Assert\Length(max: 10)]
    public string $emoji;
}
