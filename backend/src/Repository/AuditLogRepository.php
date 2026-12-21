<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\AuditLog;
use App\Entity\User;
use DateTimeInterface;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\ORM\Tools\Pagination\Paginator;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<AuditLog>
 */
class AuditLogRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, AuditLog::class);
    }

    /**
     * Find audit logs by user.
     *
     * @return AuditLog[]
     */
    public function findByUser(User $user, int $limit = 100): array
    {
        return $this->createQueryBuilder('a')
            ->where('a.user = :user')
            ->setParameter('user', $user)
            ->orderBy('a.createdAt', 'DESC')
            ->setMaxResults($limit)
            ->getQuery()
            ->getResult();
    }

    /**
     * Find audit logs with filters (for admin panel).
     *
     * @param array{user_id?: int, action?: string, date_from?: DateTimeInterface, date_to?: DateTimeInterface} $filters
     */
    public function findFiltered(array $filters, int $page = 1, int $limit = 50): Paginator
    {
        $qb = $this->createQueryBuilder('a')
            ->leftJoin('a.user', 'u')
            ->addSelect('u');

        if (isset($filters['user_id'])) {
            $qb->andWhere('a.user = :user_id')
               ->setParameter('user_id', $filters['user_id']);
        }

        if (isset($filters['action'])) {
            $qb->andWhere('a.action LIKE :action')
               ->setParameter('action', $filters['action'].'%');
        }

        if (isset($filters['date_from'])) {
            $qb->andWhere('a.createdAt >= :date_from')
               ->setParameter('date_from', $filters['date_from']);
        }

        if (isset($filters['date_to'])) {
            $qb->andWhere('a.createdAt <= :date_to')
               ->setParameter('date_to', $filters['date_to']);
        }

        $qb->orderBy('a.createdAt', 'DESC')
           ->setFirstResult(($page - 1) * $limit)
           ->setMaxResults($limit);

        return new Paginator($qb->getQuery(), fetchJoinCollection: true);
    }

    /**
     * Get distinct actions for filtering.
     *
     * @return string[]
     */
    public function getDistinctActions(): array
    {
        $result = $this->createQueryBuilder('a')
            ->select('DISTINCT a.action')
            ->orderBy('a.action', 'ASC')
            ->getQuery()
            ->getScalarResult();

        return array_column($result, 'action');
    }
}
