<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\BlindTest;
use App\Entity\User;
use DateTimeImmutable;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<BlindTest>
 */
class BlindTestRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, BlindTest::class);
    }

    public function save(BlindTest $blindTest, bool $flush = false): void
    {
        $this->getEntityManager()->persist($blindTest);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function remove(BlindTest $blindTest, bool $flush = false): void
    {
        $this->getEntityManager()->remove($blindTest);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    /**
     * @return BlindTest[]
     */
    public function findByUser(User $user, int $limit = 100): array
    {
        return $this->createQueryBuilder('bt')
            ->where('bt.user = :user')
            ->setParameter('user', $user)
            ->orderBy('bt.createdAt', 'DESC')
            ->setMaxResults($limit)
            ->getQuery()
            ->getResult();
    }

    public function findOneByIdAndUser(int $id, User $user): ?BlindTest
    {
        return $this->createQueryBuilder('bt')
            ->where('bt.id = :id')
            ->andWhere('bt.user = :user')
            ->setParameter('id', $id)
            ->setParameter('user', $user)
            ->getQuery()
            ->getOneOrNullResult();
    }

    public function findOneByShareToken(string $token): ?BlindTest
    {
        return $this->createQueryBuilder('bt')
            ->where('bt.shareToken = :token')
            ->setParameter('token', $token)
            ->getQuery()
            ->getOneOrNullResult();
    }

    public function countByUserSince(User $user, DateTimeImmutable $since): int
    {
        return (int) $this->createQueryBuilder('bt')
            ->select('COUNT(bt.id)')
            ->where('bt.user = :user')
            ->andWhere('bt.createdAt >= :since')
            ->setParameter('user', $user)
            ->setParameter('since', $since)
            ->getQuery()
            ->getSingleScalarResult();
    }
}
