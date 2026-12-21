<?php

declare(strict_types=1);

namespace App\Enum;

enum ShareScope: string
{
    case COLLECTION = 'COLLECTION';
    case WISHLIST = 'WISHLIST';
    case ALL = 'ALL';

    public function label(): string
    {
        return match ($this) {
            self::COLLECTION => 'Collection Only',
            self::WISHLIST => 'Wishlist Only',
            self::ALL => 'All Records',
        };
    }
}
