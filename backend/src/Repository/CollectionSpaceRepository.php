<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\CollectionSpace;
use App\Entity\User;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<CollectionSpace>
 */
class CollectionSpaceRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, CollectionSpace::class);
    }

    /**
     * Find all spaces for a user ordered by sortOrder.
     *
     * @return CollectionSpace[]
     */
    public function findAllByUser(User $user): array
    {
        return $this->createQueryBuilder('s')
            ->where('s.user = :user')
            ->setParameter('user', $user)
            ->orderBy('s.sortOrder', 'ASC')
            ->getQuery()
            ->getResult();
    }

    /**
     * Find a space by ID and user (security check).
     */
    public function findOneByIdAndUser(int $id, User $user): ?CollectionSpace
    {
        return $this->findOneBy(['id' => $id, 'user' => $user]);
    }

    /**
     * Get the next sort order for a user's spaces.
     */
    public function getNextSortOrder(User $user): int
    {
        $result = $this->createQueryBuilder('s')
            ->select('MAX(s.sortOrder)')
            ->where('s.user = :user')
            ->setParameter('user', $user)
            ->getQuery()
            ->getSingleScalarResult();

        return ($result ?? -1) + 1;
    }

    public function save(CollectionSpace $space, bool $flush = false): void
    {
        $this->getEntityManager()->persist($space);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function remove(CollectionSpace $space, bool $flush = false): void
    {
        $this->getEntityManager()->remove($space);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function flush(): void
    {
        $this->getEntityManager()->flush();
    }
}
