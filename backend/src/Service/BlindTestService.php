<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\BlindTest;
use App\Entity\BlindTestPlaylist;
use App\Entity\BlindTestRound;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\BlindTestGameMode;
use App\Enum\BlindTestStatus;
use App\Repository\BlindTestRepository;
use App\Repository\VinylRepository;
use Doctrine\ORM\EntityManagerInterface;
use RuntimeException;

final class BlindTestService
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly BlindTestRepository $blindTestRepository,
        private readonly VinylRepository $vinylRepository,
        private readonly DeezerService $deezerService,
    ) {
    }

    public function flush(): void
    {
        $this->entityManager->flush();
    }

    /**
     * @param array<int> $vinylIds
     * @param array<string> $teams
     * @param array<string, string[]> $players
     *
     * @throws RuntimeException
     */
    public function createBlindTest(
        User $user,
        string $name,
        array $vinylIds,
        array $teams,
        BlindTestGameMode $gameMode = BlindTestGameMode::SHARED,
        ?int $timerSeconds = null,
        ?int $playlistId = null,
        array $players = [],
        ?int $revealDurationSeconds = null,
    ): BlindTest {
        $allRounds = [];
        $roundNumber = 0;

        // Process vinyl IDs
        if (!empty($vinylIds)) {
            $vinyls = $this->vinylRepository->createQueryBuilder('v')
                ->where('v.id IN (:ids)')
                ->andWhere('v.user = :user')
                ->setParameter('ids', $vinylIds)
                ->setParameter('user', $user)
                ->getQuery()
                ->getResult();

            if (\count($vinyls) !== \count($vinylIds)) {
                throw new RuntimeException('Certains vinyles n\'ont pas été trouvés ou ne vous appartiennent pas');
            }

            foreach ($vinyls as $vinyl) {
                if (!$this->hasDeezerAudio($vinyl)) {
                    throw new RuntimeException(\sprintf('Le vinyle "%s" n\'a pas de preview Deezer. Seuls les vinyles avec previews Deezer peuvent être utilisés pour le BlindTest.', $vinyl->getTitle()));
                }
            }

            foreach ($vinyls as $vinyl) {
                $audioUrls = $this->resolveAllAudioUrls($vinyl);

                foreach ($audioUrls as $audioUrl) {
                    $round = new BlindTestRound();
                    $round->setVinyl($vinyl);
                    $round->setRoundNumber(++$roundNumber);
                    $round->setAudioUrl($audioUrl);
                    $round->setIsRevealed(false);
                    $allRounds[] = $round;
                }
            }
        }

        // Process playlist tracks
        if (null !== $playlistId) {
            $playlist = $this->entityManager->getRepository(BlindTestPlaylist::class)->find($playlistId);
            if (null === $playlist || !$playlist->isActive()) {
                throw new RuntimeException('Playlist non trouvée ou inactive');
            }

            foreach ($playlist->getTracks() as $track) {
                if (empty($track['title']) || empty($track['artist']) || empty($track['audioUrl'])) {
                    continue;
                }
                $round = new BlindTestRound();
                $round->setVinyl(null);
                $round->setExternalTitle($track['title']);
                $round->setExternalArtist($track['artist']);
                $round->setExternalCoverUrl($track['coverUrl'] ?? null);
                $round->setRoundNumber(++$roundNumber);
                $round->setAudioUrl($track['audioUrl']);
                $round->setIsRevealed(false);
                $allRounds[] = $round;
            }
        }

        if (\count($allRounds) < 3) {
            throw new RuntimeException('Au moins 3 pistes sont requises pour créer un blind test');
        }

        // Create blind test
        $blindTest = new BlindTest();
        $blindTest->setUser($user);
        $blindTest->setName($name);
        $blindTest->setStatus(BlindTestStatus::CREATED);
        $blindTest->setGameMode($gameMode);
        $blindTest->setShareToken(bin2hex(random_bytes(16)));

        if (BlindTestGameMode::FREESTYLE === $gameMode) {
            // Freestyle: no teams, no timer
            $blindTest->setTeams([]);
            $blindTest->setRevealDurationSeconds($revealDurationSeconds ?? 5);
        } else {
            $blindTest->setTeams($teams);
            $blindTest->setTimerSeconds($timerSeconds);
        }

        // Convert string[] players to object[] format
        $convertedPlayers = [];
        foreach ($players as $team => $teamPlayers) {
            $convertedPlayers[$team] = array_map(static function ($p) {
                if (\is_string($p)) {
                    return ['name' => $p, 'joinedViaQr' => false];
                }

                return $p;
            }, $teamPlayers);
        }
        $blindTest->setPlayers($convertedPlayers);

        // Shuffle all rounds for random order
        shuffle($allRounds);

        // Re-number rounds after shuffle
        foreach ($allRounds as $index => $round) {
            $round->setRoundNumber($index + 1);
            $blindTest->addRound($round);
        }

        $this->entityManager->persist($blindTest);
        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Get playable vinyls (with Deezer previews) for a user.
     * Uses a single JOIN query instead of N+1.
     *
     * @return Vinyl[]
     */
    public function getPlayableVinyls(User $user): array
    {
        return $this->vinylRepository->findVinylsWithDeezerPreviewsByUser($user);
    }

    /**
     * Get vinyls excluded from blind test (no Deezer preview).
     * Eager-loads tracks to avoid N+1.
     *
     * @return array<array{vinyl: Vinyl, reason: string}>
     */
    public function getExcludedVinyls(User $user): array
    {
        $allVinyls = $this->vinylRepository->findAllByUserWithTracks($user);
        $excluded = [];

        foreach ($allVinyls as $vinyl) {
            if (!$this->hasDeezerAudio($vinyl)) {
                $reason = $vinyl->getTracks()->isEmpty()
                    ? 'Aucune piste enregistrée'
                    : 'Aucune piste avec preview Deezer';
                $excluded[] = ['vinyl' => $vinyl, 'reason' => $reason];
            }
        }

        return $excluded;
    }

    /**
     * Start a blind test (move from CREATED to IN_PROGRESS, round 1).
     */
    public function startBlindTest(BlindTest $blindTest): BlindTest
    {
        if (BlindTestStatus::CREATED !== $blindTest->getStatus()) {
            return $blindTest; // Already started, no-op
        }

        $blindTest->setStatus(BlindTestStatus::IN_PROGRESS);
        $blindTest->nextRound(); // Move to round 1

        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Reveal the current round.
     */
    public function revealRound(BlindTest $blindTest): BlindTest
    {
        if ($blindTest->isFinished()) {
            throw new RuntimeException('Ce blind test est déjà terminé');
        }

        if (BlindTestStatus::CREATED === $blindTest->getStatus()) {
            // Auto-start if not started yet
            $this->startBlindTest($blindTest);
        }

        $currentRoundNumber = $blindTest->getCurrentRound();
        $rounds = $blindTest->getRounds()->toArray();

        foreach ($rounds as $round) {
            if ($round->getRoundNumber() === $currentRoundNumber) {
                $round->reveal();
                break;
            }
        }

        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Score the current round for a team (does NOT advance to next round).
     */
    public function scoreRound(BlindTest $blindTest, string $teamName, int $points): BlindTest
    {
        if ($blindTest->isFinished()) {
            throw new RuntimeException('Ce blind test est déjà terminé');
        }

        if (!\in_array($teamName, $blindTest->getTeams(), true)) {
            throw new RuntimeException('Équipe non valide');
        }

        if (0 !== $points) {
            $blindTest->incrementScore($teamName, $points);
        }

        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Advance to the next round or finish the game.
     */
    public function advanceToNextRound(BlindTest $blindTest): BlindTest
    {
        if ($blindTest->isFinished()) {
            throw new RuntimeException('Ce blind test est déjà terminé');
        }

        if ($blindTest->getCurrentRound() >= $blindTest->getTotalRounds()) {
            $blindTest->finish();
        } else {
            $blindTest->nextRound();
        }

        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Skip the current round without scoring.
     */
    public function skipRound(BlindTest $blindTest): BlindTest
    {
        return $this->advanceToNextRound($blindTest);
    }

    /**
     * Update blind test settings (name, timer) during a game.
     */
    public function updateSettings(BlindTest $blindTest, ?string $name, ?int $timerSeconds): BlindTest
    {
        if (null !== $name) {
            $blindTest->setName($name);
        }

        if (null !== $timerSeconds) {
            $blindTest->setTimerSeconds($timerSeconds);
        }

        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Add a team to a blind test during a game.
     */
    public function addTeam(BlindTest $blindTest, string $teamName): BlindTest
    {
        if (\in_array($teamName, $blindTest->getTeams(), true)) {
            throw new RuntimeException('Cette équipe existe déjà');
        }

        $blindTest->addTeam($teamName);
        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Finish a blind test (set status to FINISHED).
     */
    public function finishBlindTest(BlindTest $blindTest): BlindTest
    {
        if ($blindTest->isFinished()) {
            return $blindTest;
        }

        $blindTest->finish();
        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Add a player to an existing team.
     */
    public function addPlayerToTeam(BlindTest $blindTest, string $teamName, string $playerName, bool $joinedViaQr = false): BlindTest
    {
        if (!\in_array($teamName, $blindTest->getTeams(), true)) {
            throw new RuntimeException('Équipe non trouvée');
        }

        // Check team lock
        if ($blindTest->isTeamLocked($teamName)) {
            throw new RuntimeException('Cette équipe est verrouillée');
        }

        // Check max players
        $maxPlayers = $blindTest->getTeamMaxPlayers($teamName);
        $players = $blindTest->getPlayers();
        $teamPlayers = $players[$teamName] ?? [];

        if (null !== $maxPlayers && \count($teamPlayers) >= $maxPlayers) {
            throw new RuntimeException('Cette équipe est complète');
        }

        // Check duplicate (compare by name)
        foreach ($teamPlayers as $p) {
            $name = \is_string($p) ? $p : ($p['name'] ?? '');
            if ($name === $playerName) {
                throw new RuntimeException('Ce joueur est déjà dans l\'équipe');
            }
        }

        $teamPlayers[] = ['name' => $playerName, 'joinedViaQr' => $joinedViaQr];
        $players[$teamName] = $teamPlayers;
        $blindTest->setPlayers($players);

        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Edit a player's name.
     */
    public function editPlayer(BlindTest $blindTest, string $teamName, string $oldName, string $newName): BlindTest
    {
        $players = $blindTest->getPlayers();
        $teamPlayers = $players[$teamName] ?? [];

        $found = false;
        foreach ($teamPlayers as &$p) {
            $name = \is_string($p) ? $p : ($p['name'] ?? '');
            if ($name === $oldName) {
                $p = \is_string($p) ? ['name' => $newName, 'joinedViaQr' => false] : array_merge($p, ['name' => $newName]);
                $found = true;
                break;
            }
        }
        unset($p);

        if (!$found) {
            throw new RuntimeException('Joueur non trouvé');
        }

        $players[$teamName] = $teamPlayers;
        $blindTest->setPlayers($players);
        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Delete a player from a team.
     */
    public function deletePlayer(BlindTest $blindTest, string $teamName, string $playerName): BlindTest
    {
        $players = $blindTest->getPlayers();
        $teamPlayers = $players[$teamName] ?? [];

        $filtered = array_values(array_filter($teamPlayers, static function ($p) use ($playerName) {
            $name = \is_string($p) ? $p : ($p['name'] ?? '');

            return $name !== $playerName;
        }));

        if (\count($filtered) === \count($teamPlayers)) {
            throw new RuntimeException('Joueur non trouvé');
        }

        $players[$teamName] = $filtered;
        $blindTest->setPlayers($players);
        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Move a player from one team to another.
     */
    public function movePlayer(BlindTest $blindTest, string $fromTeam, string $toTeam, string $playerName): BlindTest
    {
        if (!\in_array($toTeam, $blindTest->getTeams(), true)) {
            throw new RuntimeException('Équipe de destination non trouvée');
        }

        if ($blindTest->isTeamLocked($toTeam)) {
            throw new RuntimeException('L\'équipe de destination est verrouillée');
        }

        $maxPlayers = $blindTest->getTeamMaxPlayers($toTeam);
        $players = $blindTest->getPlayers();
        $toTeamPlayers = $players[$toTeam] ?? [];

        if (null !== $maxPlayers && \count($toTeamPlayers) >= $maxPlayers) {
            throw new RuntimeException('L\'équipe de destination est complète');
        }

        // Find and remove from source team
        $fromPlayers = $players[$fromTeam] ?? [];
        $playerData = null;
        $filtered = [];
        foreach ($fromPlayers as $p) {
            $name = \is_string($p) ? $p : ($p['name'] ?? '');
            if ($name === $playerName && null === $playerData) {
                $playerData = \is_string($p) ? ['name' => $p, 'joinedViaQr' => false] : $p;
            } else {
                $filtered[] = $p;
            }
        }

        if (null === $playerData) {
            throw new RuntimeException('Joueur non trouvé dans l\'équipe source');
        }

        $players[$fromTeam] = $filtered;
        $toTeamPlayers[] = $playerData;
        $players[$toTeam] = $toTeamPlayers;
        $blindTest->setPlayers($players);
        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Update team settings (maxPlayers, locked).
     */
    public function updateTeamSettings(BlindTest $blindTest, string $teamName, ?int $maxPlayers, ?bool $locked): BlindTest
    {
        if (!\in_array($teamName, $blindTest->getTeams(), true)) {
            throw new RuntimeException('Équipe non trouvée');
        }

        $settings = $blindTest->getTeamSettings();
        $teamSetting = $settings[$teamName] ?? [];

        if (null !== $maxPlayers) {
            $teamSetting['maxPlayers'] = $maxPlayers > 0 ? $maxPlayers : null;
        }
        if (null !== $locked) {
            $teamSetting['locked'] = $locked;
        }

        $settings[$teamName] = $teamSetting;
        $blindTest->setTeamSettings($settings);
        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Rename a team across all data structures.
     */
    public function renameTeam(BlindTest $blindTest, string $oldName, string $newName): BlindTest
    {
        if (!\in_array($oldName, $blindTest->getTeams(), true)) {
            throw new RuntimeException('Équipe non trouvée');
        }

        if (\in_array($newName, $blindTest->getTeams(), true)) {
            throw new RuntimeException('Ce nom d\'équipe existe déjà');
        }

        // Save scores before setTeams() resets them
        $scores = $blindTest->getScores();

        // Update teams array
        $teams = $blindTest->getTeams();
        $teams = array_map(static fn (string $t) => $t === $oldName ? $newName : $t, $teams);
        $blindTest->setTeams($teams);

        // Update scores (using pre-saved values to avoid the reset caused by setTeams)
        if (isset($scores[$oldName])) {
            $scores[$newName] = $scores[$oldName];
            unset($scores[$oldName]);
            $blindTest->setScores($scores);
        }

        // Update players
        $players = $blindTest->getPlayers();
        if (isset($players[$oldName])) {
            $players[$newName] = $players[$oldName];
            unset($players[$oldName]);
            $blindTest->setPlayers($players);
        }

        // Update playerGuesses
        $guesses = $blindTest->getPlayerGuesses();
        $updatedGuesses = [];
        foreach ($guesses as $roundKey => $roundGuesses) {
            $updatedRoundGuesses = [];
            foreach ($roundGuesses as $key => $guess) {
                $updatedKey = str_replace($oldName.'::', $newName.'::', $key);
                $updatedRoundGuesses[$updatedKey] = $guess;
            }
            $updatedGuesses[$roundKey] = $updatedRoundGuesses;
        }
        $blindTest->setPlayerGuesses($updatedGuesses);

        // Update teamSettings
        $settings = $blindTest->getTeamSettings();
        if (isset($settings[$oldName])) {
            $settings[$newName] = $settings[$oldName];
            unset($settings[$oldName]);
            $blindTest->setTeamSettings($settings);
        }

        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Delete a team and all its associated data.
     */
    public function deleteTeam(BlindTest $blindTest, string $teamName): BlindTest
    {
        if (!\in_array($teamName, $blindTest->getTeams(), true)) {
            throw new RuntimeException('Équipe non trouvée');
        }

        $teams = $blindTest->getTeams();
        if (\count($teams) <= 1 && BlindTestStatus::CREATED !== $blindTest->getStatus()) {
            throw new RuntimeException('Au moins une équipe doit rester');
        }

        // Remove from teams
        $teams = array_values(array_filter($teams, static fn (string $t) => $t !== $teamName));
        $blindTest->setTeams($teams);

        // Remove from scores
        $scores = $blindTest->getScores();
        unset($scores[$teamName]);
        $blindTest->setScores($scores);

        // Remove from players
        $players = $blindTest->getPlayers();
        unset($players[$teamName]);
        $blindTest->setPlayers($players);

        // Remove from playerGuesses
        $guesses = $blindTest->getPlayerGuesses();
        foreach ($guesses as $roundKey => &$roundGuesses) {
            foreach ($roundGuesses as $key => $guess) {
                if (str_starts_with($key, $teamName.'::')) {
                    unset($roundGuesses[$key]);
                }
            }
        }
        unset($roundGuesses);
        $blindTest->setPlayerGuesses($guesses);

        // Remove from teamSettings
        $settings = $blindTest->getTeamSettings();
        unset($settings[$teamName]);
        $blindTest->setTeamSettings($settings);

        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Set a team's absolute score.
     */
    public function setTeamScore(BlindTest $blindTest, string $teamName, int $score): BlindTest
    {
        if (!\in_array($teamName, $blindTest->getTeams(), true)) {
            throw new RuntimeException('Équipe non trouvée');
        }

        $scores = $blindTest->getScores();
        $scores[$teamName] = $score;
        $blindTest->setScores($scores);
        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Set a player's guess for the current round.
     */
    public function setPlayerGuess(BlindTest $blindTest, int $roundNumber, string $teamName, string $playerName, bool $foundTitle, bool $foundArtist): BlindTest
    {
        $guesses = $blindTest->getPlayerGuesses();
        $key = $teamName.'::'.$playerName;
        $roundKey = (string) $roundNumber;

        if (!isset($guesses[$roundKey])) {
            $guesses[$roundKey] = [];
        }

        $guesses[$roundKey][$key] = ['foundTitle' => $foundTitle, 'foundArtist' => $foundArtist];
        $blindTest->setPlayerGuesses($guesses);
        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Add a reaction (capped at 50 entries).
     */
    public function addReaction(BlindTest $blindTest, string $teamName, string $playerName, string $emoji): BlindTest
    {
        $reactions = $blindTest->getReactions();
        $reactions[] = [
            'playerName' => $playerName,
            'teamName' => $teamName,
            'emoji' => $emoji,
            'timestamp' => time(),
        ];

        // Cap at 50
        if (\count($reactions) > 50) {
            $reactions = \array_slice($reactions, -50);
        }

        $blindTest->setReactions($reactions);
        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Remove a round from the blind test and renumber subsequent rounds.
     */
    public function removeRound(BlindTest $blindTest, BlindTestRound $round): BlindTest
    {
        if ($blindTest->isFinished()) {
            throw new RuntimeException('Impossible de modifier un blind test terminé');
        }

        $roundNumber = $round->getRoundNumber();

        // Cannot remove current or past rounds
        if ($roundNumber <= $blindTest->getCurrentRound()) {
            throw new RuntimeException('Impossible de supprimer une manche déjà jouée ou en cours');
        }

        // Remove the round
        $blindTest->removeRound($round);
        $this->entityManager->remove($round);

        // Renumber subsequent rounds
        foreach ($blindTest->getRounds() as $r) {
            if ($r->getRoundNumber() > $roundNumber) {
                $r->setRoundNumber($r->getRoundNumber() - 1);
            }
        }

        $this->entityManager->flush();

        return $blindTest;
    }

    /**
     * Refresh the audio URL for the current round (Deezer preview URLs expire after ~15 minutes).
     */
    public function refreshCurrentRoundUrl(BlindTest $blindTest): void
    {
        $currentRoundNumber = $blindTest->getCurrentRound();
        if ($currentRoundNumber <= 0) {
            return;
        }

        $round = null;
        foreach ($blindTest->getRounds() as $r) {
            if ($r->getRoundNumber() === $currentRoundNumber) {
                $round = $r;
                break;
            }
        }

        if (null === $round) {
            return;
        }

        $freshUrl = $this->resolveRoundFreshUrl($round);
        if (null !== $freshUrl) {
            $round->setAudioUrl($freshUrl);
            $this->entityManager->flush();
        }
    }

    /**
     * Resolve a fresh Deezer preview URL for a single round.
     */
    private function resolveRoundFreshUrl(BlindTestRound $round): ?string
    {
        if (null !== $round->getVinyl()) {
            // Vinyl-based round: find matching track by base URL, use its deezerTrackId
            $vinyl = $round->getVinyl();
            $roundBasePath = explode('?', $round->getAudioUrl())[0];

            foreach ($vinyl->getTracks() as $track) {
                if (null === $track->getDeezerTrackId() || null === $track->getDeezerPreviewUrl()) {
                    continue;
                }

                $trackBasePath = explode('?', $track->getDeezerPreviewUrl())[0];
                if ($trackBasePath === $roundBasePath) {
                    $freshUrl = $this->deezerService->getTrackPreviewById($track->getDeezerTrackId());
                    if (null !== $freshUrl) {
                        $track->setDeezerPreviewUrl($freshUrl);
                    }

                    return $freshUrl;
                }
            }
        }

        return null;
    }

    /**
     * Check if vinyl has at least one track with Deezer preview.
     */
    private function hasDeezerAudio(Vinyl $vinyl): bool
    {
        foreach ($vinyl->getTracks() as $track) {
            if (null !== $track->getDeezerPreviewUrl()) {
                return true;
            }
        }

        return false;
    }

    /**
     * Resolve ALL Deezer preview URLs for a vinyl.
     *
     * @return string[]
     */
    private function resolveAllAudioUrls(Vinyl $vinyl): array
    {
        $audioUrls = [];

        foreach ($vinyl->getTracks() as $track) {
            $previewUrl = $track->getDeezerPreviewUrl();
            if (null !== $previewUrl) {
                $audioUrls[] = $previewUrl;
            }
        }

        if (empty($audioUrls)) {
            throw new RuntimeException('Aucune preview Deezer disponible pour le vinyle: '.$vinyl->getTitle());
        }

        return $audioUrls;
    }
}
