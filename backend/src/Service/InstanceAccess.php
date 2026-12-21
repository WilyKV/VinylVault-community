<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\User;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

final readonly class InstanceAccess
{
    public const MEMBER_ROLE = 'ROLE_VINYLVAULT_MEMBER';

    public function __construct(
        #[Autowire('%kernel.environment%')]
        private string $environment,
    ) {
    }

    public function isRestricted(): bool
    {
        return 'test' !== $this->environment;
    }

    public function allows(User $user): bool
    {
        return !$this->isRestricted() || $user->isAdmin() || \in_array(self::MEMBER_ROLE, $user->getRoles(), true);
    }
}
