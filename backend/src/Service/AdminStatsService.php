<?php

declare(strict_types=1);

namespace App\Service;

use App\DTO\Response\AdminStatsResponse;
use App\Repository\UserRepository;
use DateTimeImmutable;

final class AdminStatsService
{
    private const STANDARD_TIERS = ['free', 'standard', 'premium'];

    public function __construct(
        private readonly UserRepository $userRepository,
    ) {
    }

    public function getStats(): AdminStatsResponse
    {
        $users = $this->userRepository->findAll();
        $totalUsers = \count($users);

        $usersByTier = ['free' => 0, 'standard' => 0, 'premium' => 0, 'custom' => 0];
        $recentSignups = 0;
        $sevenDaysAgo = new DateTimeImmutable('-7 days');

        foreach ($users as $user) {
            $tier = $user->getSubscriptionTierRaw();
            if (\in_array($tier, self::STANDARD_TIERS, true)) {
                ++$usersByTier[$tier];
            } else {
                ++$usersByTier['custom'];
            }

            if ($user->getCreatedAt() >= $sevenDaysAgo) {
                ++$recentSignups;
            }
        }

        return new AdminStatsResponse(
            totalUsers: $totalUsers,
            usersByTier: $usersByTier,
            recentSignups: $recentSignups,
        );
    }
}
