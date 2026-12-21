<?php

declare(strict_types=1);

namespace App\Enum;

enum BlindTestStatus: string
{
    case CREATED = 'created';
    case IN_PROGRESS = 'in_progress';
    case FINISHED = 'finished';

    public function getLabel(): string
    {
        return match ($this) {
            self::CREATED => 'Créé',
            self::IN_PROGRESS => 'En cours',
            self::FINISHED => 'Terminé',
        };
    }
}
