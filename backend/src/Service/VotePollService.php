<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\User;
use App\Entity\Vinyl;
use App\Entity\VoteEntry;
use App\Entity\VotePoll;
use App\Entity\VotePollVinyl;
use App\Enum\RecordStatus;
use App\Repository\VinylRepository;
use App\Repository\VoteEntryRepository;
use Doctrine\ORM\EntityManagerInterface;
use RuntimeException;

final class VotePollService
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly VoteEntryRepository $voteEntryRepository,
        private readonly VinylRepository $vinylRepository,
    ) {
    }

    /**
     * Create a new vote poll from wishlist vinyls.
     *
     * @param array<int> $vinylIds
     */
    public function createPoll(User $user, string $title, ?string $description, array $vinylIds): VotePoll
    {
        if (\count($vinylIds) < 2) {
            throw new RuntimeException('Au moins 2 vinyles sont requis');
        }

        // Fetch vinyls from wishlist
        $vinyls = $this->vinylRepository->createQueryBuilder('v')
            ->where('v.id IN (:ids)')
            ->andWhere('v.user = :user')
            ->andWhere('v.status = :status')
            ->setParameter('ids', $vinylIds)
            ->setParameter('user', $user)
            ->setParameter('status', RecordStatus::WISHLIST)
            ->getQuery()
            ->getResult();

        if (\count($vinyls) !== \count($vinylIds)) {
            throw new RuntimeException('Certains vinyles sont introuvables ou ne sont pas dans votre wishlist');
        }

        $poll = new VotePoll();
        $poll->setUser($user);
        $poll->setTitle($title);
        $poll->setDescription($description);

        // Add vinyls to poll
        foreach ($vinyls as $index => $vinyl) {
            $pollVinyl = new VotePollVinyl();
            $pollVinyl->setVinyl($vinyl);
            $pollVinyl->setSortOrder($index);
            $poll->addPollVinyl($pollVinyl);
        }

        $this->entityManager->persist($poll);
        $this->entityManager->flush();

        return $poll;
    }

    /**
     * Cast a vote.
     */
    public function castVote(VotePoll $poll, int $vinylId, string $fingerprint, string $ipAddress, ?string $userAgent): VoteEntry
    {
        if (!$poll->isActive()) {
            throw new RuntimeException('Ce sondage est fermé');
        }

        // Generate voter hash
        $voterHash = $this->generateVoterHash($fingerprint, $ipAddress, $userAgent);

        // Check if already voted
        if ($this->voteEntryRepository->hasVoted($poll, $voterHash)) {
            throw new RuntimeException('Vous avez déjà voté pour ce sondage');
        }

        // Find vinyl in poll
        $vinyl = $this->findVinylInPoll($poll, $vinylId);
        if (null === $vinyl) {
            throw new RuntimeException('Ce vinyle ne fait pas partie du sondage');
        }

        $entry = new VoteEntry();
        $entry->setPoll($poll);
        $entry->setVinyl($vinyl);
        $entry->setVoterHash($voterHash);
        $entry->setIpAddress($ipAddress);
        $entry->setUserAgent($userAgent);

        $this->voteEntryRepository->save($entry, true);

        return $entry;
    }

    /**
     * Check if voter has already voted.
     */
    public function hasVoted(VotePoll $poll, string $fingerprint, string $ipAddress, ?string $userAgent): bool
    {
        $voterHash = $this->generateVoterHash($fingerprint, $ipAddress, $userAgent);

        return $this->voteEntryRepository->hasVoted($poll, $voterHash);
    }

    /**
     * Get vote counts for a poll.
     *
     * @return array<int, int>
     */
    public function getVoteCounts(VotePoll $poll): array
    {
        return $this->voteEntryRepository->getVoteCountsByPoll($poll);
    }

    /**
     * Get vote counts for multiple polls in a single query (avoids N+1 in list endpoints).
     *
     * @param VotePoll[] $polls
     *
     * @return array<int, array<int, int>> pollId => (vinylId => count)
     */
    public function getVoteCountsForPolls(array $polls): array
    {
        return $this->voteEntryRepository->getVoteCountsByPolls($polls);
    }

    /**
     * Close a poll.
     */
    public function closePoll(VotePoll $poll): void
    {
        $poll->close();
        $this->entityManager->flush();
    }

    /**
     * Generate secure voter hash.
     */
    private function generateVoterHash(string $fingerprint, string $ipAddress, ?string $userAgent): string
    {
        $data = $fingerprint.'|'.$ipAddress.'|'.($userAgent ?? '');

        return hash('sha256', $data);
    }

    /**
     * Find vinyl in poll.
     */
    private function findVinylInPoll(VotePoll $poll, int $vinylId): ?Vinyl
    {
        foreach ($poll->getPollVinyls() as $pollVinyl) {
            if ($pollVinyl->getVinyl()->getId() === $vinylId) {
                return $pollVinyl->getVinyl();
            }
        }

        return null;
    }
}
