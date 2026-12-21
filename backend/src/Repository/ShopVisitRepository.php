<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\RecordShop;
use App\Entity\ShopVisit;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<ShopVisit>
 */
class ShopVisitRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, ShopVisit::class);
    }

    /**
     * Find all visits for a record shop.
     *
     * @return ShopVisit[]
     */
    public function findByRecordShop(RecordShop $recordShop): array
    {
        return $this->createQueryBuilder('v')
            ->where('v.recordShop = :shop')
            ->setParameter('shop', $recordShop)
            ->orderBy('v.visitedAt', 'DESC')
            ->getQuery()
            ->getResult();
    }

    /**
     * Find a visit by ID and record shop.
     */
    public function findOneByIdAndRecordShop(int $id, RecordShop $recordShop): ?ShopVisit
    {
        return $this->createQueryBuilder('v')
            ->where('v.id = :id')
            ->andWhere('v.recordShop = :shop')
            ->setParameter('id', $id)
            ->setParameter('shop', $recordShop)
            ->getQuery()
            ->getOneOrNullResult();
    }

    public function save(ShopVisit $visit, bool $flush = false): void
    {
        $this->getEntityManager()->persist($visit);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function remove(ShopVisit $visit, bool $flush = false): void
    {
        $this->getEntityManager()->remove($visit);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }
}
