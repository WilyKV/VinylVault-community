<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\FeatureTrialUsage;
use App\Entity\User;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<FeatureTrialUsage>
 */
class FeatureTrialUsageRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, FeatureTrialUsage::class);
    }

    public function findByUserAndFeature(User $user, string $featureKey): ?FeatureTrialUsage
    {
        return $this->findOneBy(['user' => $user, 'featureKey' => $featureKey]);
    }

    /** @return list<FeatureTrialUsage> */
    public function findAllByUser(User $user): array
    {
        return $this->findBy(['user' => $user]);
    }

    public function hasConsumed(User $user, string $featureKey): bool
    {
        return null !== $this->findByUserAndFeature($user, $featureKey);
    }
}
