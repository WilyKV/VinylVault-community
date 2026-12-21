<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\BlindTest;

final class BlindTestResponse
{
    /**
     * @param array<string> $teams
     * @param array<string, int> $scores
     * @param array<string, array<array{name: string, joinedViaQr: bool}>> $players
     * @param array<BlindTestRoundResponse> $rounds
     */
    public function __construct(
        public readonly int $id,
        public readonly string $name,
        public readonly string $status,
        public readonly string $gameMode,
        public readonly ?int $timerSeconds,
        public readonly array $teams,
        public readonly array $scores,
        public readonly array $players,
        public readonly ?string $shareToken,
        public readonly ?int $revealDurationSeconds,
        public readonly int $currentRound,
        public readonly int $totalRounds,
        public readonly array $rounds,
        public readonly string $createdAt,
        public readonly ?string $finishedAt,
        public readonly array $teamSettings = [],
        public readonly array $playerGuesses = [],
        public readonly array $reactions = [],
        public readonly bool $autoReveal = true,
        public readonly bool $autoAdvance = true,
        public readonly ?int $autoAdvanceSeconds = null,
        public readonly bool $isPaused = false,
        public readonly ?string $pausedAt = null,
    ) {
    }

    public static function fromEntity(BlindTest $blindTest, bool $includeRounds = true): self
    {
        $rounds = [];
        if ($includeRounds) {
            foreach ($blindTest->getRounds() as $round) {
                $rounds[] = BlindTestRoundResponse::fromEntity(
                    $round,
                    true,
                );
            }
        }

        return new self(
            id: $blindTest->getId() ?? 0,
            name: $blindTest->getName(),
            status: $blindTest->getStatus()->value,
            gameMode: $blindTest->getGameMode()->value,
            timerSeconds: $blindTest->getTimerSeconds(),
            teams: $blindTest->getTeams(),
            scores: $blindTest->getScores(),
            players: $blindTest->getPlayers(),
            shareToken: $blindTest->getShareToken(),
            revealDurationSeconds: $blindTest->getRevealDurationSeconds(),
            currentRound: $blindTest->getCurrentRound(),
            totalRounds: $blindTest->getTotalRounds(),
            rounds: $rounds,
            createdAt: $blindTest->getCreatedAt()->format('c'),
            finishedAt: $blindTest->getFinishedAt()?->format('c'),
            teamSettings: $blindTest->getTeamSettings(),
            playerGuesses: $blindTest->getPlayerGuesses(),
            reactions: $blindTest->getReactions(),
            autoReveal: $blindTest->getAutoReveal(),
            autoAdvance: $blindTest->getAutoAdvance(),
            autoAdvanceSeconds: $blindTest->getAutoAdvanceSeconds(),
            isPaused: $blindTest->isPaused(),
            pausedAt: $blindTest->getPausedAt()?->format('c'),
        );
    }

    /**
     * Public version: no audioUrl in rounds (spectators can't cheat).
     */
    public static function fromEntityPublic(BlindTest $blindTest): self
    {
        $rounds = [];
        foreach ($blindTest->getRounds() as $round) {
            $rounds[] = BlindTestRoundResponse::fromEntityPublic(
                $round,
                $round->getRoundNumber() <= $blindTest->getCurrentRound(),
            );
        }

        return new self(
            id: $blindTest->getId() ?? 0,
            name: $blindTest->getName(),
            status: $blindTest->getStatus()->value,
            gameMode: $blindTest->getGameMode()->value,
            timerSeconds: $blindTest->getTimerSeconds(),
            teams: $blindTest->getTeams(),
            scores: $blindTest->getScores(),
            players: $blindTest->getPlayers(),
            shareToken: $blindTest->getShareToken(),
            revealDurationSeconds: $blindTest->getRevealDurationSeconds(),
            currentRound: $blindTest->getCurrentRound(),
            totalRounds: $blindTest->getTotalRounds(),
            rounds: $rounds,
            createdAt: $blindTest->getCreatedAt()->format('c'),
            finishedAt: $blindTest->getFinishedAt()?->format('c'),
            teamSettings: $blindTest->getTeamSettings(),
            playerGuesses: $blindTest->getPlayerGuesses(),
            reactions: $blindTest->getReactions(),
            autoReveal: $blindTest->getAutoReveal(),
            autoAdvance: $blindTest->getAutoAdvance(),
            autoAdvanceSeconds: $blindTest->getAutoAdvanceSeconds(),
            isPaused: $blindTest->isPaused(),
            pausedAt: $blindTest->getPausedAt()?->format('c'),
        );
    }
}
