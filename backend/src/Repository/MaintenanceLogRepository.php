<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\MaintenanceLog;
use App\Entity\Vinyl;
use DateTimeImmutable;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<MaintenanceLog>
 */
class MaintenanceLogRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, MaintenanceLog::class);
    }

    /**
     * Find all maintenance logs for a vinyl, ordered by performed date (most recent first).
     *
     * @return MaintenanceLog[]
     */
    public function findByVinyl(Vinyl $vinyl): array
    {
        return $this->createQueryBuilder('m')
            ->where('m.vinyl = :vinyl')
            ->setParameter('vinyl', $vinyl)
            ->orderBy('m.performedAt', 'DESC')
            ->getQuery()
            ->getResult();
    }

    /**
     * Find upcoming maintenance (where nextDueAt is set and in the future).
     *
     * @return MaintenanceLog[]
     */
    public function findUpcomingForVinyl(Vinyl $vinyl): array
    {
        return $this->createQueryBuilder('m')
            ->where('m.vinyl = :vinyl')
            ->andWhere('m.nextDueAt IS NOT NULL')
            ->andWhere('m.nextDueAt >= :now')
            ->setParameter('vinyl', $vinyl)
            ->setParameter('now', new DateTimeImmutable())
            ->orderBy('m.nextDueAt', 'ASC')
            ->getQuery()
            ->getResult();
    }

    public function save(MaintenanceLog $maintenanceLog, bool $flush = false): void
    {
        $this->getEntityManager()->persist($maintenanceLog);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function remove(MaintenanceLog $maintenanceLog, bool $flush = false): void
    {
        $this->getEntityManager()->remove($maintenanceLog);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }
}
