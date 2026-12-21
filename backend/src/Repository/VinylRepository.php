<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\ORM\Tools\Pagination\Paginator;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Vinyl>
 */
class VinylRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Vinyl::class);
    }

    /**
     * Find vinyls for a user with filters, sorting, and pagination.
     *
     * @return Paginator<Vinyl>
     */
    public function findByUserWithFilters(
        User $user,
        ?RecordStatus $status = null,
        ?string $search = null,
        string $sortBy = 'addedDate',
        string $sortOrder = 'DESC',
        int $page = 1,
        int $limit = 20,
    ): Paginator {
        $qb = $this->createQueryBuilder('v')
            ->leftJoin('v.tracks', 't')
            ->addSelect('t')
            ->where('v.user = :user')
            ->setParameter('user', $user);

        if (null !== $status) {
            $qb->andWhere('v.status = :status')
                ->setParameter('status', $status);
        }

        if (null !== $search && '' !== $search) {
            $qb->andWhere('(LOWER(v.title) LIKE LOWER(:search) OR LOWER(v.artist) LIKE LOWER(:search) OR LOWER(v.genre) LIKE LOWER(:search))')
                ->setParameter('search', '%'.$search.'%');
        }

        // Validate and apply sorting
        $allowedSortFields = ['addedDate', 'artist', 'title', 'year', 'estimatedPrice', 'paidPrice', 'createdAt'];
        if (!\in_array($sortBy, $allowedSortFields, true)) {
            $sortBy = 'addedDate';
        }

        $sortOrder = 'ASC' === strtoupper($sortOrder) ? 'ASC' : 'DESC';
        $qb->orderBy('v.'.$sortBy, $sortOrder)->addOrderBy('v.id', 'DESC');

        // Apply pagination
        $qb->setFirstResult(($page - 1) * $limit)
            ->setMaxResults($limit);

        return new Paginator($qb->getQuery(), fetchJoinCollection: true);
    }

    /**
     * Find all vinyls for a user (no pagination).
     *
     * @return Vinyl[]
     */
    public function findAllByUser(User $user, ?RecordStatus $status = null): array
    {
        $qb = $this->createQueryBuilder('v')
            ->where('v.user = :user')
            ->setParameter('user', $user)
            ->orderBy('v.addedDate', 'DESC');

        if (null !== $status) {
            $qb->andWhere('v.status = :status')
                ->setParameter('status', $status);
        }

        return $qb->getQuery()->getResult();
    }

    /**
     * Find all vinyls for a user with tracks eager-loaded (avoids N+1 on getTracks()).
     *
     * @return Vinyl[]
     */
    public function findAllByUserWithTracks(User $user, ?RecordStatus $status = null): array
    {
        $qb = $this->createQueryBuilder('v')
            ->leftJoin('v.tracks', 't')
            ->addSelect('t')
            ->where('v.user = :user')
            ->setParameter('user', $user)
            ->orderBy('v.addedDate', 'DESC');

        if (null !== $status) {
            $qb->andWhere('v.status = :status')
                ->setParameter('status', $status);
        }

        return $qb->getQuery()->getResult();
    }

    /**
     * Find vinyls that have at least one track with a Deezer preview URL.
     * Used by BlindTestService to avoid N+1 queries.
     *
     * @return Vinyl[]
     */
    public function findVinylsWithDeezerPreviewsByUser(User $user): array
    {
        return $this->createQueryBuilder('v')
            ->innerJoin('v.tracks', 't')
            ->addSelect('t')
            ->where('v.user = :user')
            ->andWhere('t.deezerPreviewUrl IS NOT NULL')
            ->setParameter('user', $user)
            ->orderBy('v.addedDate', 'DESC')
            ->getQuery()
            ->getResult();
    }

    /**
     * Count vinyls by status for a user.
     *
     * @return array{owned: int, wishlist: int, total: int}
     */
    public function countByStatusForUser(User $user): array
    {
        $qb = $this->createQueryBuilder('v')
            ->select('v.status, COUNT(v.id) as count')
            ->where('v.user = :user')
            ->setParameter('user', $user)
            ->groupBy('v.status');

        $results = $qb->getQuery()->getResult();

        $counts = [
            'owned' => 0,
            'wishlist' => 0,
            'total' => 0,
        ];

        foreach ($results as $result) {
            $status = $result['status'];
            $count = (int) $result['count'];

            if (RecordStatus::OWNED === $status) {
                $counts['owned'] = $count;
            } elseif (RecordStatus::WISHLIST === $status) {
                $counts['wishlist'] = $count;
            }

            $counts['total'] += $count;
        }

        return $counts;
    }

    /**
     * Calculate total values for a user's collection.
     * totalSpent = sum of (paidPrice if set, otherwise estimatedPrice) for each vinyl
     * totalValue = sum of estimatedPrice for all vinyls (market value)
     * profit = totalValue - totalSpent.
     *
     * @return array{totalValue: float, totalSpent: float, profit: float}
     */
    public function calculateValuesForUser(User $user): array
    {
        // Get all owned vinyls to calculate properly
        $vinyls = $this->findAllByUser($user, RecordStatus::OWNED);

        $totalValue = 0.0;
        $totalSpent = 0.0;

        foreach ($vinyls as $vinyl) {
            // Market value (estimated price)
            $estimatedPrice = $vinyl->getEstimatedPrice() ?? 0;
            $totalValue += $estimatedPrice;

            // Spent = paid price if set, otherwise estimated price
            $paidPrice = $vinyl->getPaidPrice();
            if (null !== $paidPrice) {
                $totalSpent += $paidPrice;
            } else {
                $totalSpent += $estimatedPrice;
            }
        }

        return [
            'totalValue' => $totalValue,
            'totalSpent' => $totalSpent,
            'profit' => $totalValue - $totalSpent,
        ];
    }

    /**
     * Get genre distribution for a user.
     *
     * @return array<string, int>
     */
    public function getGenreDistributionForUser(User $user, ?RecordStatus $status = null): array
    {
        $qb = $this->createQueryBuilder('v')
            ->select('v.genre')
            ->where('v.user = :user')
            ->andWhere('v.genre IS NOT NULL')
            ->setParameter('user', $user);

        if (null !== $status) {
            $qb->andWhere('v.status = :status')
                ->setParameter('status', $status);
        }

        $results = $qb->getQuery()->getResult();

        $genreCounts = [];
        foreach ($results as $result) {
            $genres = explode(',', $result['genre']);
            foreach ($genres as $genre) {
                $genre = trim($genre);
                if ('' === $genre) {
                    continue;
                }
                if (!isset($genreCounts[$genre])) {
                    $genreCounts[$genre] = 0;
                }
                ++$genreCounts[$genre];
            }
        }

        arsort($genreCounts);

        return $genreCounts;
    }

    /**
     * Find a vinyl by ID and user (security check).
     */
    public function findOneByIdAndUser(int $id, User $user): ?Vinyl
    {
        return $this->findOneBy(['id' => $id, 'user' => $user]);
    }

    /**
     * Check if a barcode exists in user's collection/wishlist.
     *
     * @return array{inCollection: bool, inWishlist: bool, vinyl: ?Vinyl}
     */
    public function checkBarcodeForUser(string $barcode, User $user): array
    {
        $vinyl = $this->findOneBy(['barcode' => $barcode, 'user' => $user]);

        if (null === $vinyl) {
            return [
                'inCollection' => false,
                'inWishlist' => false,
                'vinyl' => null,
            ];
        }

        return [
            'inCollection' => RecordStatus::OWNED === $vinyl->getStatus(),
            'inWishlist' => RecordStatus::WISHLIST === $vinyl->getStatus(),
            'vinyl' => $vinyl,
        ];
    }

    /**
     * Check if a Discogs ID exists in user's collection/wishlist.
     *
     * @return array{inCollection: bool, inWishlist: bool, vinyl: ?Vinyl}
     */
    public function checkDiscogsIdForUser(int $discogsId, User $user): array
    {
        $vinyl = $this->findOneBy(['discogsId' => $discogsId, 'user' => $user]);

        if (null === $vinyl) {
            return [
                'inCollection' => false,
                'inWishlist' => false,
                'vinyl' => null,
            ];
        }

        return [
            'inCollection' => RecordStatus::OWNED === $vinyl->getStatus(),
            'inWishlist' => RecordStatus::WISHLIST === $vinyl->getStatus(),
            'vinyl' => $vinyl,
        ];
    }

    /**
     * @param int[] $ids
     *
     * @return array<int, array<string, bool>>
     */
    public function discogsStatuses(User $user, array $ids): array
    {
        $rows = $this->createQueryBuilder('v')
            ->select('v.discogsId', 'v.status')
            ->where('v.user = :user AND v.discogsId IN (:ids)')
            ->setParameter('user', $user)
            ->setParameter('ids', $ids)
            ->getQuery()->getResult();

        $statuses = [];
        foreach ($rows as $row) {
            $status = $row['status'];
            $statuses[$row['discogsId']][$status instanceof RecordStatus ? $status->value : $status] = true;
        }

        return $statuses;
    }

    public function save(Vinyl $vinyl, bool $flush = false): void
    {
        $this->getEntityManager()->persist($vinyl);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function remove(Vinyl $vinyl, bool $flush = false): void
    {
        $this->getEntityManager()->remove($vinyl);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    /**
     * Count vinyls by user and status.
     */
    public function countByUserAndStatus(User $user, RecordStatus $status): int
    {
        return (int) $this->createQueryBuilder('v')
            ->select('COUNT(v.id)')
            ->where('v.user = :user')
            ->andWhere('v.status = :status')
            ->setParameter('user', $user)
            ->setParameter('status', $status)
            ->getQuery()
            ->getSingleScalarResult();
    }
}
