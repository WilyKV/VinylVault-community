<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class MovePlayerRequest
{
    #[Assert\NotBlank(message: 'L\'équipe de destination est requise')]
    public string $toTeam;
}
