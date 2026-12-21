<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\User;
use App\Entity\VotePoll;
use DateTimeImmutable;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<VotePoll>
 */
class VotePollRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, VotePoll::class);
    }

    public function save(VotePoll $poll, bool $flush = false): void
    {
        $this->getEntityManager()->persist($poll);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function remove(VotePoll $poll, bool $flush = false): void
    {
        $this->getEntityManager()->remove($poll);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    /**
     * @return VotePoll[]
     */
    public function findByUser(User $user, int $limit = 100): array
    {
        return $this->createQueryBuilder('vp')
            ->leftJoin('vp.pollVinyls', 'pv')
            ->addSelect('pv')
            ->where('vp.user = :user')
            ->setParameter('user', $user)
            ->orderBy('vp.createdAt', 'DESC')
            ->setMaxResults($limit)
            ->getQuery()
            ->getResult();
    }

    public function findOneByIdAndUser(int $id, User $user): ?VotePoll
    {
        return $this->createQueryBuilder('vp')
            ->where('vp.id = :id')
            ->andWhere('vp.user = :user')
            ->setParameter('id', $id)
            ->setParameter('user', $user)
            ->getQuery()
            ->getOneOrNullResult();
    }

    public function findValidByToken(string $token): ?VotePoll
    {
        return $this->findOneBy(['token' => $token]);
    }

    public function countByUserSince(User $user, DateTimeImmutable $since): int
    {
        return (int) $this->createQueryBuilder('vp')
            ->select('COUNT(vp.id)')
            ->where('vp.user = :user')
            ->andWhere('vp.createdAt >= :since')
            ->setParameter('user', $user)
            ->setParameter('since', $since)
            ->getQuery()
            ->getSingleScalarResult();
    }
}
