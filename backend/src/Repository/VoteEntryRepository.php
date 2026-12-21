<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\VoteEntry;
use App\Entity\VotePoll;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<VoteEntry>
 */
class VoteEntryRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, VoteEntry::class);
    }

    public function save(VoteEntry $entry, bool $flush = false): void
    {
        $this->getEntityManager()->persist($entry);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function hasVoted(VotePoll $poll, string $voterHash): bool
    {
        $count = $this->createQueryBuilder('ve')
            ->select('COUNT(ve.id)')
            ->where('ve.poll = :poll')
            ->andWhere('ve.voterHash = :hash')
            ->setParameter('poll', $poll)
            ->setParameter('hash', $voterHash)
            ->getQuery()
            ->getSingleScalarResult();

        return $count > 0;
    }

    /**
     * Get vote counts by vinyl for a poll.
     *
     * @return array<int, int> vinylId => count
     */
    public function getVoteCountsByPoll(VotePoll $poll): array
    {
        $results = $this->createQueryBuilder('ve')
            ->select('IDENTITY(ve.vinyl) as vinylId, COUNT(ve.id) as voteCount')
            ->where('ve.poll = :poll')
            ->setParameter('poll', $poll)
            ->groupBy('ve.vinyl')
            ->getQuery()
            ->getResult();

        $counts = [];
        foreach ($results as $result) {
            $counts[(int) $result['vinylId']] = (int) $result['voteCount'];
        }

        return $counts;
    }

    /**
     * Get vote counts for multiple polls in a single query (avoids N+1).
     *
     * @param VotePoll[] $polls
     *
     * @return array<int, array<int, int>> pollId => (vinylId => count)
     */
    public function getVoteCountsByPolls(array $polls): array
    {
        if ([] === $polls) {
            return [];
        }

        $results = $this->createQueryBuilder('ve')
            ->select('IDENTITY(ve.poll) as pollId, IDENTITY(ve.vinyl) as vinylId, COUNT(ve.id) as voteCount')
            ->where('ve.poll IN (:polls)')
            ->setParameter('polls', $polls)
            ->groupBy('ve.poll, ve.vinyl')
            ->getQuery()
            ->getResult();

        $countsByPoll = [];
        foreach ($results as $result) {
            $pollId = (int) $result['pollId'];
            $vinylId = (int) $result['vinylId'];
            $countsByPoll[$pollId][$vinylId] = (int) $result['voteCount'];
        }

        return $countsByPoll;
    }
}
