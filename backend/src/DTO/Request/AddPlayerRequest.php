<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class AddPlayerRequest
{
    #[Assert\NotBlank(message: 'Le nom du joueur est requis')]
    #[Assert\Length(
        min: 1,
        max: 50,
        minMessage: 'Le nom du joueur doit contenir au moins {{ limit }} caractère',
        maxMessage: 'Le nom du joueur ne peut pas dépasser {{ limit }} caractères',
    )]
    public string $playerName;
}
