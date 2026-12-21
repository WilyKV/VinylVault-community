<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\VotePoll;

final class VotePollResponse
{
    /**
     * @param array<VotePollVinylResponse> $vinyls
     * @param array<int, int> $voteCounts
     */
    public function __construct(
        public readonly int $id,
        public readonly string $token,
        public readonly string $title,
        public readonly ?string $description,
        public readonly string $status,
        public readonly array $vinyls,
        public readonly array $voteCounts,
        public readonly int $totalVotes,
        public readonly string $publicUrl,
        public readonly string $createdAt,
        public readonly ?string $closedAt,
    ) {
    }

    /**
     * @param array<int, int> $voteCounts
     */
    public static function fromEntity(VotePoll $poll, array $voteCounts = []): self
    {
        $vinyls = [];
        foreach ($poll->getPollVinyls() as $pollVinyl) {
            $vinylId = $pollVinyl->getVinyl()->getId();
            $count = $voteCounts[$vinylId] ?? 0;
            $vinyls[] = VotePollVinylResponse::fromEntity($pollVinyl, $count);
        }

        return new self(
            id: $poll->getId() ?? 0,
            token: $poll->getToken(),
            title: $poll->getTitle(),
            description: $poll->getDescription(),
            status: $poll->getStatus()->value,
            vinyls: $vinyls,
            voteCounts: $voteCounts,
            totalVotes: $poll->getTotalVotes(),
            publicUrl: '/vote/'.$poll->getToken(),
            createdAt: $poll->getCreatedAt()->format('c'),
            closedAt: $poll->getClosedAt()?->format('c'),
        );
    }
}
