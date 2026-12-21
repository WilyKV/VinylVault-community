<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\User;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\SecurityBundle\Security;

final readonly class CataloguePilot
{
    public function __construct(
        private Connection $db,
        private bool $catalogueBetaEnabled,
        private bool $cataloguePrivatePilot,
        private ?Security $security = null,
        private ?InstanceAccess $instanceAccess = null,
    ) {
    }

    public function isPrivate(): bool
    {
        return !($this->instanceAccess?->isRestricted() ?? false) && $this->cataloguePrivatePilot;
    }

    public function isEnabled(): bool
    {
        $enabled = $this->db->fetchOne('SELECT enabled FROM catalogue_pilot WHERE id = 1');

        return false === $enabled ? $this->catalogueBetaEnabled : (bool) $enabled;
    }

    public function isEnabledFor(?User $user = null): bool
    {
        if ($this->instanceAccess?->isRestricted()) {
            return false;
        }

        $user ??= $this->currentUser();

        return ($this->isPrivate() || $this->catalogueBetaEnabled || $user?->isCatalogueBetaTester()) && $this->isEnabled();
    }

    public function usesIndependentCatalogue(?User $user = null): bool
    {
        return $this->isPrivate() || $this->isEnabledFor($user);
    }

    public function setEnabled(bool $enabled, int $adminId): void
    {
        $this->db->executeStatement(
            'INSERT INTO catalogue_pilot (id, enabled, updated_at, updated_by) VALUES (1, ?, UTC_TIMESTAMP(), ?) ON DUPLICATE KEY UPDATE enabled = ?, updated_at = UTC_TIMESTAMP(), updated_by = ?',
            [(int) $enabled, $adminId, (int) $enabled, $adminId],
        );
    }

    private function currentUser(): ?User
    {
        $user = $this->security?->getUser();

        return $user instanceof User ? $user : null;
    }
}
