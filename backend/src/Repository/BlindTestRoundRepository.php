<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\BlindTestRound;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<BlindTestRound>
 */
class BlindTestRoundRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, BlindTestRound::class);
    }

    public function save(BlindTestRound $round, bool $flush = false): void
    {
        $this->getEntityManager()->persist($round);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function remove(BlindTestRound $round, bool $flush = false): void
    {
        $this->getEntityManager()->remove($round);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }
}
