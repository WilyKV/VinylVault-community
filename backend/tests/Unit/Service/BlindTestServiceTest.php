<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Entity\BlindTest;
use App\Entity\BlindTestRound;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\BlindTestStatus;
use App\Repository\BlindTestRepository;
use App\Repository\VinylRepository;
use App\Service\BlindTestService;
use App\Service\DeezerService;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use RuntimeException;

class BlindTestServiceTest extends TestCase
{
    private BlindTestService $service;

    private MockObject&EntityManagerInterface $entityManager;

    private MockObject&BlindTestRepository $blindTestRepository;

    private MockObject&VinylRepository $vinylRepository;

    private MockObject&DeezerService $deezerService;

    protected function setUp(): void
    {
        $this->entityManager = $this->createMock(EntityManagerInterface::class);
        $this->blindTestRepository = $this->createMock(BlindTestRepository::class);
        $this->vinylRepository = $this->createMock(VinylRepository::class);
        $this->deezerService = $this->createMock(DeezerService::class);

        $this->service = new BlindTestService(
            $this->entityManager,
            $this->blindTestRepository,
            $this->vinylRepository,
            $this->deezerService,
        );
    }

    // -----------------------------------------------------------------------
    // Helper
    // -----------------------------------------------------------------------

    private function makeBlindTest(array $teams = ['Alpha', 'Beta'], int $rounds = 3): BlindTest
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        $bt = new BlindTest();
        $bt->setUser($user);
        $bt->setName('Test Blind Test');
        $bt->setTeams($teams);

        for ($i = 1; $i <= $rounds; ++$i) {
            $round = new BlindTestRound();
            $round->setRoundNumber($i);
            $round->setAudioUrl('https://cdn.deezer.com/preview/'.$i.'.mp3');
            $round->setIsRevealed(false);
            $bt->addRound($round);
        }

        return $bt;
    }

    // -----------------------------------------------------------------------
    // startBlindTest
    // -----------------------------------------------------------------------

    public function testStartBlindTestTransitionsToInProgress(): void
    {
        $bt = $this->makeBlindTest();
        $this->assertSame(BlindTestStatus::CREATED, $bt->getStatus());

        $this->entityManager->expects($this->atLeastOnce())->method('flush');

        $result = $this->service->startBlindTest($bt);

        $this->assertSame(BlindTestStatus::IN_PROGRESS, $result->getStatus());
        $this->assertSame(1, $result->getCurrentRound());
    }

    public function testStartBlindTestIsNoOpIfAlreadyStarted(): void
    {
        $bt = $this->makeBlindTest();
        $bt->setStatus(BlindTestStatus::IN_PROGRESS);
        $bt->setCurrentRound(2);

        $this->entityManager->expects($this->never())->method('flush');

        $result = $this->service->startBlindTest($bt);

        $this->assertSame(BlindTestStatus::IN_PROGRESS, $result->getStatus());
        $this->assertSame(2, $result->getCurrentRound());
    }

    // -----------------------------------------------------------------------
    // revealRound
    // -----------------------------------------------------------------------

    public function testRevealRoundMarksCurrentRoundRevealed(): void
    {
        $bt = $this->makeBlindTest();
        $bt->setStatus(BlindTestStatus::IN_PROGRESS);
        $bt->setCurrentRound(1);

        $this->entityManager->expects($this->atLeastOnce())->method('flush');

        $result = $this->service->revealRound($bt);

        $rounds = $result->getRounds()->toArray();
        $round1 = array_filter($rounds, static fn ($r) => 1 === $r->getRoundNumber());
        $this->assertTrue(array_values($round1)[0]->isRevealed());
    }

    public function testRevealRoundAutoStartsIfCreated(): void
    {
        $bt = $this->makeBlindTest();
        $this->assertSame(BlindTestStatus::CREATED, $bt->getStatus());

        $this->entityManager->expects($this->atLeastOnce())->method('flush');

        $result = $this->service->revealRound($bt);

        $this->assertSame(BlindTestStatus::IN_PROGRESS, $result->getStatus());
    }

    public function testRevealRoundThrowsIfFinished(): void
    {
        $bt = $this->makeBlindTest();
        $bt->finish();

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('terminé');

        $this->service->revealRound($bt);
    }

    // -----------------------------------------------------------------------
    // scoreRound
    // -----------------------------------------------------------------------

    public function testScoreRoundIncrementsTeamScore(): void
    {
        $bt = $this->makeBlindTest(['Alpha', 'Beta']);
        $bt->setStatus(BlindTestStatus::IN_PROGRESS);
        $bt->setCurrentRound(1);

        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->scoreRound($bt, 'Alpha', 3);

        $scores = $result->getScores();
        $this->assertSame(3, $scores['Alpha']);
        $this->assertSame(0, $scores['Beta']);
    }

    public function testScoreRoundZeroPointsDoesNotCallIncrement(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $bt->setStatus(BlindTestStatus::IN_PROGRESS);

        // flush is still called (to persist the unchanged entity)
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->scoreRound($bt, 'Alpha', 0);

        $this->assertSame(0, $result->getScores()['Alpha']);
    }

    public function testScoreRoundThrowsIfFinished(): void
    {
        $bt = $this->makeBlindTest();
        $bt->finish();

        $this->expectException(RuntimeException::class);

        $this->service->scoreRound($bt, 'Alpha', 1);
    }

    public function testScoreRoundThrowsIfInvalidTeam(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $bt->setStatus(BlindTestStatus::IN_PROGRESS);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('Équipe non valide');

        $this->service->scoreRound($bt, 'NonExistent', 1);
    }

    // -----------------------------------------------------------------------
    // advanceToNextRound
    // -----------------------------------------------------------------------

    public function testAdvanceToNextRoundIncrementsRound(): void
    {
        $bt = $this->makeBlindTest(rounds: 3);
        $bt->setStatus(BlindTestStatus::IN_PROGRESS);
        $bt->setCurrentRound(1);

        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->advanceToNextRound($bt);

        $this->assertSame(2, $result->getCurrentRound());
        $this->assertFalse($result->isFinished());
    }

    public function testAdvanceToNextRoundFinishesWhenAtLastRound(): void
    {
        $bt = $this->makeBlindTest(rounds: 3);
        $bt->setStatus(BlindTestStatus::IN_PROGRESS);
        $bt->setCurrentRound(3); // Last round

        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->advanceToNextRound($bt);

        $this->assertTrue($result->isFinished());
        $this->assertNotNull($result->getFinishedAt());
    }

    public function testAdvanceToNextRoundThrowsIfFinished(): void
    {
        $bt = $this->makeBlindTest();
        $bt->finish();

        $this->expectException(RuntimeException::class);

        $this->service->advanceToNextRound($bt);
    }

    // -----------------------------------------------------------------------
    // addTeam
    // -----------------------------------------------------------------------

    public function testAddTeamAddsNewTeam(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->addTeam($bt, 'Beta');

        $this->assertContains('Beta', $result->getTeams());
        $this->assertArrayHasKey('Beta', $result->getScores());
    }

    public function testAddTeamThrowsIfTeamAlreadyExists(): void
    {
        $bt = $this->makeBlindTest(['Alpha', 'Beta']);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('existe déjà');

        $this->service->addTeam($bt, 'Alpha');
    }

    // -----------------------------------------------------------------------
    // finishBlindTest
    // -----------------------------------------------------------------------

    public function testFinishBlindTestSetsStatusToFinished(): void
    {
        $bt = $this->makeBlindTest();
        $bt->setStatus(BlindTestStatus::IN_PROGRESS);

        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->finishBlindTest($bt);

        $this->assertTrue($result->isFinished());
        $this->assertNotNull($result->getFinishedAt());
    }

    public function testFinishBlindTestIsNoOpIfAlreadyFinished(): void
    {
        $bt = $this->makeBlindTest();
        $bt->finish();

        $this->entityManager->expects($this->never())->method('flush');

        $result = $this->service->finishBlindTest($bt);

        $this->assertTrue($result->isFinished());
    }

    // -----------------------------------------------------------------------
    // updateSettings
    // -----------------------------------------------------------------------

    public function testUpdateSettingsChangesNameAndTimer(): void
    {
        $bt = $this->makeBlindTest();
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->updateSettings($bt, 'New Name', 30);

        $this->assertSame('New Name', $result->getName());
        $this->assertSame(30, $result->getTimerSeconds());
    }

    public function testUpdateSettingsWithNullValuesDoesNotOverwrite(): void
    {
        $bt = $this->makeBlindTest();
        $bt->setTimerSeconds(60);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->updateSettings($bt, null, null);

        $this->assertSame('Test Blind Test', $result->getName());
        $this->assertSame(60, $result->getTimerSeconds());
    }

    // -----------------------------------------------------------------------
    // addPlayerToTeam
    // -----------------------------------------------------------------------

    public function testAddPlayerToTeamAddsPlayer(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->addPlayerToTeam($bt, 'Alpha', 'Alice');

        $players = $result->getPlayers();
        $this->assertCount(1, $players['Alpha']);
        $this->assertSame('Alice', $players['Alpha'][0]['name']);
        $this->assertFalse($players['Alpha'][0]['joinedViaQr']);
    }

    public function testAddPlayerToTeamThrowsIfTeamNotFound(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('Équipe non trouvée');

        $this->service->addPlayerToTeam($bt, 'NonExistent', 'Alice');
    }

    public function testAddPlayerToTeamThrowsIfTeamLocked(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $bt->setTeamSettings(['Alpha' => ['locked' => true]]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('verrouillée');

        $this->service->addPlayerToTeam($bt, 'Alpha', 'Alice');
    }

    public function testAddPlayerToTeamThrowsIfTeamFull(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $bt->setTeamSettings(['Alpha' => ['maxPlayers' => 1]]);
        $bt->setPlayers(['Alpha' => [['name' => 'Alice', 'joinedViaQr' => false]]]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('complète');

        $this->service->addPlayerToTeam($bt, 'Alpha', 'Bob');
    }

    public function testAddPlayerToTeamThrowsIfDuplicatePlayer(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $bt->setPlayers(['Alpha' => [['name' => 'Alice', 'joinedViaQr' => false]]]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('déjà');

        $this->service->addPlayerToTeam($bt, 'Alpha', 'Alice');
    }

    // -----------------------------------------------------------------------
    // editPlayer
    // -----------------------------------------------------------------------

    public function testEditPlayerRenamesPlayer(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $bt->setPlayers(['Alpha' => [['name' => 'Alice', 'joinedViaQr' => false]]]);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->editPlayer($bt, 'Alpha', 'Alice', 'Alicia');

        $players = $result->getPlayers();
        $this->assertSame('Alicia', $players['Alpha'][0]['name']);
    }

    public function testEditPlayerThrowsIfPlayerNotFound(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $bt->setPlayers(['Alpha' => [['name' => 'Alice', 'joinedViaQr' => false]]]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('non trouvé');

        $this->service->editPlayer($bt, 'Alpha', 'NonExistent', 'New');
    }

    // -----------------------------------------------------------------------
    // deletePlayer
    // -----------------------------------------------------------------------

    public function testDeletePlayerRemovesPlayer(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $bt->setPlayers([
            'Alpha' => [
                ['name' => 'Alice', 'joinedViaQr' => false],
                ['name' => 'Bob', 'joinedViaQr' => false],
            ],
        ]);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->deletePlayer($bt, 'Alpha', 'Alice');

        $players = $result->getPlayers();
        $this->assertCount(1, $players['Alpha']);
        $this->assertSame('Bob', $players['Alpha'][0]['name']);
    }

    public function testDeletePlayerThrowsIfPlayerNotFound(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $bt->setPlayers(['Alpha' => [['name' => 'Alice', 'joinedViaQr' => false]]]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('non trouvé');

        $this->service->deletePlayer($bt, 'Alpha', 'NonExistent');
    }

    // -----------------------------------------------------------------------
    // renameTeam
    // -----------------------------------------------------------------------

    public function testRenameTeamUpdatesTeamsAndScores(): void
    {
        $bt = $this->makeBlindTest(['Alpha', 'Beta']);
        $scores = $bt->getScores();
        $scores['Alpha'] = 10;
        $bt->setScores($scores);

        $bt->setPlayers(['Alpha' => [['name' => 'Alice', 'joinedViaQr' => false]]]);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->renameTeam($bt, 'Alpha', 'Omega');

        $this->assertContains('Omega', $result->getTeams());
        $this->assertNotContains('Alpha', $result->getTeams());
        $this->assertSame(10, $result->getScores()['Omega']);
        $this->assertArrayNotHasKey('Alpha', $result->getScores());
        $this->assertArrayHasKey('Omega', $result->getPlayers());
    }

    public function testRenameTeamThrowsIfOldTeamNotFound(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('non trouvée');

        $this->service->renameTeam($bt, 'NonExistent', 'Omega');
    }

    public function testRenameTeamThrowsIfNewNameAlreadyTaken(): void
    {
        $bt = $this->makeBlindTest(['Alpha', 'Beta']);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('existe déjà');

        $this->service->renameTeam($bt, 'Alpha', 'Beta');
    }

    // -----------------------------------------------------------------------
    // deleteTeam
    // -----------------------------------------------------------------------

    public function testDeleteTeamRemovesTeamAndItsData(): void
    {
        $bt = $this->makeBlindTest(['Alpha', 'Beta']);
        $bt->setPlayers([
            'Alpha' => [['name' => 'Alice', 'joinedViaQr' => false]],
            'Beta' => [],
        ]);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->deleteTeam($bt, 'Alpha');

        $this->assertNotContains('Alpha', $result->getTeams());
        $this->assertContains('Beta', $result->getTeams());
        $this->assertArrayNotHasKey('Alpha', $result->getScores());
        $this->assertArrayNotHasKey('Alpha', $result->getPlayers());
    }

    public function testDeleteTeamThrowsIfTeamNotFound(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('non trouvée');

        $this->service->deleteTeam($bt, 'NonExistent');
    }

    // -----------------------------------------------------------------------
    // setTeamScore
    // -----------------------------------------------------------------------

    public function testSetTeamScoreSetsAbsoluteScore(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->setTeamScore($bt, 'Alpha', 42);

        $this->assertSame(42, $result->getScores()['Alpha']);
    }

    public function testSetTeamScoreThrowsIfInvalidTeam(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('non trouvée');

        $this->service->setTeamScore($bt, 'NonExistent', 5);
    }

    // -----------------------------------------------------------------------
    // setPlayerGuess
    // -----------------------------------------------------------------------

    public function testSetPlayerGuessRecordsGuess(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->setPlayerGuess($bt, 1, 'Alpha', 'Alice', true, false);

        $guesses = $result->getPlayerGuesses();
        $this->assertArrayHasKey('1', $guesses);
        $this->assertArrayHasKey('Alpha::Alice', $guesses['1']);
        $this->assertTrue($guesses['1']['Alpha::Alice']['foundTitle']);
        $this->assertFalse($guesses['1']['Alpha::Alice']['foundArtist']);
    }

    // -----------------------------------------------------------------------
    // addReaction
    // -----------------------------------------------------------------------

    public function testAddReactionStoresReaction(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->addReaction($bt, 'Alpha', 'Alice', '🎵');

        $reactions = $result->getReactions();
        $this->assertCount(1, $reactions);
        $this->assertSame('🎵', $reactions[0]['emoji']);
        $this->assertSame('Alice', $reactions[0]['playerName']);
    }

    public function testAddReactionCappsAt50(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);

        // Pre-fill with 50 reactions
        $existing = array_fill(0, 50, [
            'playerName' => 'X',
            'teamName' => 'Alpha',
            'emoji' => '🎸',
            'timestamp' => time(),
        ]);
        $bt->setReactions($existing);

        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->addReaction($bt, 'Alpha', 'Alice', '🎵');

        $this->assertCount(50, $result->getReactions());
        // The new reaction should be the last one
        $reactions = $result->getReactions();
        $this->assertSame('🎵', end($reactions)['emoji']);
    }

    // -----------------------------------------------------------------------
    // getPlayableVinyls
    // -----------------------------------------------------------------------

    public function testGetPlayableVinylsDelegatesToRepository(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        $vinyl = $this->createMock(Vinyl::class);

        $this->vinylRepository->expects($this->once())
            ->method('findVinylsWithDeezerPreviewsByUser')
            ->with($user)
            ->willReturn([$vinyl]);

        $result = $this->service->getPlayableVinyls($user);

        $this->assertCount(1, $result);
        $this->assertSame($vinyl, $result[0]);
    }

    // -----------------------------------------------------------------------
    // updateTeamSettings
    // -----------------------------------------------------------------------

    public function testUpdateTeamSettingsSetsMaxPlayersAndLocked(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->updateTeamSettings($bt, 'Alpha', 4, true);

        $settings = $result->getTeamSettings();
        $this->assertSame(4, $settings['Alpha']['maxPlayers']);
        $this->assertTrue($settings['Alpha']['locked']);
    }

    public function testUpdateTeamSettingsThrowsIfTeamNotFound(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('non trouvée');

        $this->service->updateTeamSettings($bt, 'NonExistent', 4, false);
    }

    public function testUpdateTeamSettingsMaxPlayersZeroBecomesNull(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->updateTeamSettings($bt, 'Alpha', 0, null);

        $settings = $result->getTeamSettings();
        $this->assertNull($settings['Alpha']['maxPlayers']);
    }

    // -----------------------------------------------------------------------
    // movePlayer
    // -----------------------------------------------------------------------

    public function testMovePlayerMovesPlayerBetweenTeams(): void
    {
        $bt = $this->makeBlindTest(['Alpha', 'Beta']);
        $bt->setPlayers([
            'Alpha' => [['name' => 'Alice', 'joinedViaQr' => false]],
            'Beta' => [],
        ]);
        $this->entityManager->expects($this->once())->method('flush');

        $result = $this->service->movePlayer($bt, 'Alpha', 'Beta', 'Alice');

        $players = $result->getPlayers();
        $this->assertCount(0, $players['Alpha']);
        $this->assertCount(1, $players['Beta']);
        $this->assertSame('Alice', $players['Beta'][0]['name']);
    }

    public function testMovePlayerThrowsIfDestinationTeamNotFound(): void
    {
        $bt = $this->makeBlindTest(['Alpha']);
        $bt->setPlayers(['Alpha' => [['name' => 'Alice', 'joinedViaQr' => false]]]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('destination non trouvée');

        $this->service->movePlayer($bt, 'Alpha', 'NonExistent', 'Alice');
    }

    public function testMovePlayerThrowsIfPlayerNotFoundInSource(): void
    {
        $bt = $this->makeBlindTest(['Alpha', 'Beta']);
        $bt->setPlayers(['Alpha' => [], 'Beta' => []]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('non trouvé');

        $this->service->movePlayer($bt, 'Alpha', 'Beta', 'NonExistent');
    }
}
