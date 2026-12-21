<?php

declare(strict_types=1);

namespace App\Enum;

enum SubscriptionTier: string
{
    case FREE = 'free';
    case STANDARD = 'standard';
    case PREMIUM = 'premium';

    public function getLabel(): string
    {
        return match ($this) {
            self::FREE => 'Gratuit',
            self::STANDARD => 'Pass Mélomane',
            self::PREMIUM => 'Pass Passionné',
        };
    }

    public function getDescription(): string
    {
        return match ($this) {
            self::FREE => 'Découverte limitée - collection 10, wishlist 5',
            self::STANDARD => 'Collection 25, wishlist 25, partage, RPM, digger, analyse financière basique',
            self::PREMIUM => 'Limites étendues + IA, blind test, recommandations, partage social',
        };
    }

    public function isFreeTier(): bool
    {
        return self::FREE === $this;
    }

    public function isStandardTier(): bool
    {
        return self::STANDARD === $this;
    }

    public function isPremiumTier(): bool
    {
        return self::PREMIUM === $this;
    }

    public function isPaid(): bool
    {
        return self::STANDARD === $this || self::PREMIUM === $this;
    }

    public function getStripePriceIdEnvKey(): ?string
    {
        return match ($this) {
            self::FREE => null,
            self::STANDARD => 'STRIPE_STANDARD_PRICE_ID',
            self::PREMIUM => 'STRIPE_PREMIUM_PRICE_ID',
        };
    }
}
