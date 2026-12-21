<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\RecordShop;
use App\Entity\User;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<RecordShop>
 */
class RecordShopRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, RecordShop::class);
    }

    /**
     * Find all record shops for a user.
     *
     * @return RecordShop[]
     */
    public function findByUser(User $user): array
    {
        return $this->createQueryBuilder('r')
            ->where('r.user = :user')
            ->setParameter('user', $user)
            ->orderBy('r.name', 'ASC')
            ->getQuery()
            ->getResult();
    }

    /**
     * Find a record shop by ID and user (security check).
     */
    public function findOneByIdAndUser(int $id, User $user): ?RecordShop
    {
        return $this->findOneBy(['id' => $id, 'user' => $user]);
    }

    /**
     * Find favorite record shops for a user.
     *
     * @return RecordShop[]
     */
    public function findFavoritesByUser(User $user): array
    {
        return $this->createQueryBuilder('r')
            ->where('r.user = :user')
            ->andWhere('r.isFavorite = true')
            ->setParameter('user', $user)
            ->orderBy('r.name', 'ASC')
            ->getQuery()
            ->getResult();
    }

    public function countByUser(User $user): int
    {
        return (int) $this->createQueryBuilder('r')
            ->select('COUNT(r.id)')
            ->where('r.user = :user')
            ->setParameter('user', $user)
            ->getQuery()
            ->getSingleScalarResult();
    }

    public function save(RecordShop $recordShop, bool $flush = false): void
    {
        $this->getEntityManager()->persist($recordShop);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function remove(RecordShop $recordShop, bool $flush = false): void
    {
        $this->getEntityManager()->remove($recordShop);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }
}
