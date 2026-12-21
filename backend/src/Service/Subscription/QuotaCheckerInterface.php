<?php

declare(strict_types=1);

namespace App\Service\Subscription;

use App\Entity\User;

interface QuotaCheckerInterface
{
    public function getType(): string;

    public function getLimit(User $user): ?int;

    public function getCurrentUsage(User $user): int;

    public function canPerform(User $user): bool;
}
