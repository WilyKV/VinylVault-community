<?php

declare(strict_types=1);

namespace App\DTO\Trial;

use DateTimeImmutable;

final readonly class TrialConsumptionResult
{
    private function __construct(
        public bool $consumed,
        public bool $alreadyConsumed,
        public string $featureKey,
        public DateTimeImmutable $consumedAt,
    ) {
    }

    public static function consumed(string $featureKey, DateTimeImmutable $at): self
    {
        return new self(true, false, $featureKey, $at);
    }

    public static function alreadyConsumed(string $featureKey, DateTimeImmutable $at): self
    {
        return new self(false, true, $featureKey, $at);
    }
}
