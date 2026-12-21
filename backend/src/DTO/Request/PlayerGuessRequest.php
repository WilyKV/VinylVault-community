<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class PlayerGuessRequest
{
    #[Assert\NotBlank]
    public string $teamName;

    #[Assert\NotBlank]
    public string $playerName;

    public bool $foundTitle = false;

    public bool $foundArtist = false;
}
