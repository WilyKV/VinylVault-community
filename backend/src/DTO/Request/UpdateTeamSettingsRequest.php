<?php

declare(strict_types=1);

namespace App\DTO\Request;

final class UpdateTeamSettingsRequest
{
    public ?int $maxPlayers = null;

    public ?bool $locked = null;
}
