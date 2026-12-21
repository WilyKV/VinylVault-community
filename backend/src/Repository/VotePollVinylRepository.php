<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\VotePollVinyl;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<VotePollVinyl>
 */
class VotePollVinylRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, VotePollVinyl::class);
    }
}
