<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\AiUsageLog;
use App\Entity\User;
use DateTimeImmutable;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<AiUsageLog>
 */
class AiUsageLogRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, AiUsageLog::class);
    }

    public function save(AiUsageLog $log, bool $flush = false): void
    {
        $this->getEntityManager()->persist($log);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function sumCostCentsForUserSince(User $user, DateTimeImmutable $since): int
    {
        $result = $this->createQueryBuilder('a')
            ->select('COALESCE(SUM(a.estimatedCostCents), 0)')
            ->where('a.user = :user')
            ->andWhere('a.createdAt >= :since')
            ->setParameter('user', $user)
            ->setParameter('since', $since)
            ->getQuery()
            ->getSingleScalarResult();

        return (int) $result;
    }

    public function countProposalMessagesForUserSince(User $user, DateTimeImmutable $since): int
    {
        $result = $this->createQueryBuilder('a')
            ->select('COUNT(a.id)')
            ->where('a.user = :user')
            ->andWhere('a.createdAt >= :since')
            ->andWhere('a.hasSuggestions = true')
            ->setParameter('user', $user)
            ->setParameter('since', $since)
            ->getQuery()
            ->getSingleScalarResult();

        return (int) $result;
    }

    public function countMessagesForUserSince(User $user, DateTimeImmutable $since): int
    {
        $result = $this->createQueryBuilder('a')
            ->select('COUNT(a.id)')
            ->where('a.user = :user')
            ->andWhere('a.createdAt >= :since')
            ->setParameter('user', $user)
            ->setParameter('since', $since)
            ->getQuery()
            ->getSingleScalarResult();

        return (int) $result;
    }

    /**
     * @return AiUsageLog[]
     */
    public function findByUserAndMonth(User $user, int $year, int $month): array
    {
        $start = new DateTimeImmutable(\sprintf('%d-%02d-01', $year, $month));
        $end = $start->modify('first day of next month');

        return $this->createQueryBuilder('a')
            ->where('a.user = :user')
            ->andWhere('a.createdAt >= :start')
            ->andWhere('a.createdAt < :end')
            ->setParameter('user', $user)
            ->setParameter('start', $start)
            ->setParameter('end', $end)
            ->orderBy('a.createdAt', 'DESC')
            ->getQuery()
            ->getResult();
    }
}
