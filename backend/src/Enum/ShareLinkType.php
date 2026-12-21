<?php

declare(strict_types=1);

namespace App\Enum;

enum ShareLinkType: string
{
    case PERMANENT = 'PERMANENT';
    case TEMPORARY = 'TEMPORARY';

    public function label(): string
    {
        return match ($this) {
            self::PERMANENT => 'Permanent',
            self::TEMPORARY => 'Temporary',
        };
    }
}
