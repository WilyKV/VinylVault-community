<?php

declare(strict_types=1);

namespace App\Enum;

enum VotePollStatus: string
{
    case ACTIVE = 'active';
    case CLOSED = 'closed';

    public function getLabel(): string
    {
        return match ($this) {
            self::ACTIVE => 'Actif',
            self::CLOSED => 'Fermé',
        };
    }
}
