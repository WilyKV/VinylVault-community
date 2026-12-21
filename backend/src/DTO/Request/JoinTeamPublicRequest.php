<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class JoinTeamPublicRequest
{
    #[Assert\NotBlank(message: 'Le nom de l\'equipe est requis')]
    public string $teamName;

    #[Assert\NotBlank(message: 'Le pseudo est requis')]
    #[Assert\Length(
        min: 1,
        max: 50,
        minMessage: 'Le pseudo doit contenir au moins {{ limit }} caractere',
        maxMessage: 'Le pseudo ne peut pas depasser {{ limit }} caracteres',
    )]
    public string $playerName;
}
