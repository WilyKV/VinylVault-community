<?php

declare(strict_types=1);

namespace App\Enum;

enum VinylCondition: string
{
    case MINT = 'MINT';
    case NEAR_MINT = 'NEAR_MINT';
    case VERY_GOOD_PLUS = 'VERY_GOOD_PLUS';
    case VERY_GOOD = 'VERY_GOOD';
    case GOOD = 'GOOD';
    case POOR = 'POOR';

    public function label(): string
    {
        return match ($this) {
            self::MINT => 'Mint (M)',
            self::NEAR_MINT => 'Near Mint (NM)',
            self::VERY_GOOD_PLUS => 'Very Good Plus (VG+)',
            self::VERY_GOOD => 'Very Good (VG)',
            self::GOOD => 'Good (G)',
            self::POOR => 'Poor (P)',
        };
    }

    public function shortLabel(): string
    {
        return match ($this) {
            self::MINT => 'M',
            self::NEAR_MINT => 'NM',
            self::VERY_GOOD_PLUS => 'VG+',
            self::VERY_GOOD => 'VG',
            self::GOOD => 'G',
            self::POOR => 'P',
        };
    }

    public static function fromString(string $value): ?self
    {
        $normalized = strtoupper(str_replace([' ', '-'], '_', $value));

        return self::tryFrom($normalized);
    }
}
