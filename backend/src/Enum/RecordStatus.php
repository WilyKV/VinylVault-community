<?php

declare(strict_types=1);

namespace App\Enum;

enum RecordStatus: string
{
    case OWNED = 'OWNED';
    case WISHLIST = 'WISHLIST';

    public function label(): string
    {
        return match ($this) {
            self::OWNED => 'Owned',
            self::WISHLIST => 'Wishlist',
        };
    }

    public static function fromString(string $value): ?self
    {
        return self::tryFrom(strtoupper($value));
    }
}
