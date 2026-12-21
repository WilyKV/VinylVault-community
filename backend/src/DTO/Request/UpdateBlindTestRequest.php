<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class UpdateBlindTestRequest
{
    #[Assert\Length(
        min: 3,
        max: 255,
        minMessage: 'Le nom doit contenir au moins {{ limit }} caractères',
        maxMessage: 'Le nom ne peut pas dépasser {{ limit }} caractères',
    )]
    public ?string $name = null;

    #[Assert\Range(
        min: 10,
        max: 120,
        notInRangeMessage: 'Le timer doit être entre {{ min }} et {{ max }} secondes',
    )]
    public ?int $timerSeconds = null;
}
