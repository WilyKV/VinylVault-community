<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\Track;
use App\Entity\Vinyl;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Track>
 */
class TrackRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Track::class);
    }

    /**
     * Find all tracks for a vinyl, ordered by sort order.
     *
     * @return Track[]
     */
    public function findByVinyl(Vinyl $vinyl): array
    {
        return $this->createQueryBuilder('t')
            ->where('t.vinyl = :vinyl')
            ->setParameter('vinyl', $vinyl)
            ->orderBy('t.sortOrder', 'ASC')
            ->getQuery()
            ->getResult();
    }

    public function save(Track $track, bool $flush = false): void
    {
        $this->getEntityManager()->persist($track);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function remove(Track $track, bool $flush = false): void
    {
        $this->getEntityManager()->remove($track);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }
}
