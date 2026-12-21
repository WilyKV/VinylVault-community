<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class BlindTestScoreRequest
{
    #[Assert\NotBlank(message: 'Le nom de l\'équipe est requis')]
    #[Assert\Length(
        min: 1,
        max: 50,
        minMessage: 'Le nom de l\'équipe doit contenir au moins {{ limit }} caractère',
        maxMessage: 'Le nom de l\'équipe ne peut pas dépasser {{ limit }} caractères',
    )]
    public string $teamName;

    #[Assert\NotNull]
    #[Assert\Range(min: -1, max: 2)]
    public int $points = 1;
}
