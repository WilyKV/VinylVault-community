<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\ShareLink;
use App\Entity\User;
use DateTimeImmutable;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<ShareLink>
 */
class ShareLinkRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, ShareLink::class);
    }

    /**
     * Find a share link by its token.
     */
    public function findByToken(string $token): ?ShareLink
    {
        return $this->findOneBy(['token' => $token]);
    }

    /**
     * Find a valid (active and not expired) share link by token.
     */
    public function findValidByToken(string $token): ?ShareLink
    {
        $shareLink = $this->findByToken($token);

        if (null === $shareLink) {
            return null;
        }

        return $shareLink->isValid() ? $shareLink : null;
    }

    /**
     * Find all share links for a user.
     *
     * @return ShareLink[]
     */
    public function findByUser(User $user, bool $activeOnly = false): array
    {
        $qb = $this->createQueryBuilder('s')
            ->where('s.user = :user')
            ->setParameter('user', $user)
            ->orderBy('s.createdAt', 'DESC');

        if ($activeOnly) {
            $qb->andWhere('s.isActive = true');
        }

        return $qb->getQuery()->getResult();
    }

    /**
     * Find a share link by ID and user (security check).
     */
    public function findOneByIdAndUser(int $id, User $user): ?ShareLink
    {
        return $this->findOneBy(['id' => $id, 'user' => $user]);
    }

    /**
     * Delete expired temporary links.
     */
    public function deleteExpiredLinks(): int
    {
        $qb = $this->createQueryBuilder('s')
            ->delete()
            ->where('s.type = :type')
            ->andWhere('s.expiresAt IS NOT NULL')
            ->andWhere('s.expiresAt < :now')
            ->setParameter('type', 'TEMPORARY')
            ->setParameter('now', new DateTimeImmutable());

        return $qb->getQuery()->execute();
    }

    public function save(ShareLink $shareLink, bool $flush = false): void
    {
        $this->getEntityManager()->persist($shareLink);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function remove(ShareLink $shareLink, bool $flush = false): void
    {
        $this->getEntityManager()->remove($shareLink);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    /**
     * Count share links by user.
     */
    public function countByUser(User $user): int
    {
        return (int) $this->createQueryBuilder('s')
            ->select('COUNT(s.id)')
            ->where('s.user = :user')
            ->setParameter('user', $user)
            ->getQuery()
            ->getSingleScalarResult();
    }
}
