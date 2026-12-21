<?php

declare(strict_types=1);

namespace App\DTO\Response;

final class AdminStatsResponse
{
    public function __construct(
        public readonly int $totalUsers,
        public readonly array $usersByTier,
        public readonly int $recentSignups,
    ) {
    }
}
