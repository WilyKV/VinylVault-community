<?php

declare(strict_types=1);

namespace App\Tests\Functional\Api;

use App\Entity\BlindTest;
use App\Entity\BlindTestPlaylist;
use App\Entity\Track;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use App\Enum\SubscriptionTier;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Functional test suite for BlindTestController.
 * Covers: creation (playlist-based and vinyl-based), premium gating, list, show, start,
 * finish, share token, delete.
 *
 * No real Deezer calls: we use admin playlists seeded in DB for creation tests,
 * or vinyls with pre-seeded deezerPreviewUrl tracks for vinyl-based tests.
 */
final class BlindTestControllerTest extends WebTestCase
{
    private KernelBrowser $client;

    private EntityManagerInterface $entityManager;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $container = static::getContainer();
        $this->entityManager = $container->get(EntityManagerInterface::class);

        $connection = $this->entityManager->getConnection();
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=0');
        $connection->executeStatement('TRUNCATE TABLE blind_test_round');
        $connection->executeStatement('TRUNCATE TABLE blind_test_creation_log');
        $connection->executeStatement('TRUNCATE TABLE blind_test');
        $connection->executeStatement('TRUNCATE TABLE blind_test_playlist');
        $connection->executeStatement('TRUNCATE TABLE audit_log');
        $connection->executeStatement('TRUNCATE TABLE refresh_token');
        $connection->executeStatement('TRUNCATE TABLE track');
        $connection->executeStatement('TRUNCATE TABLE vinyl');
        $connection->executeStatement('TRUNCATE TABLE share_link');
        $connection->executeStatement('TRUNCATE TABLE `user`');
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=1');
    }

    // =========================================================================
    // CREATE BLIND TEST
    // =========================================================================

    public function testCreateBlindTestWithPlaylist(): void
    {
        $user = $this->createPremiumUser('bt-create@bt-test.app');
        $jwt = $this->createJwt($user);
        $playlist = $this->createTestPlaylist();

        $this->client->request(
            'POST',
            '/api/blind-tests',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'name' => 'My Test Blind Test',
                'gameMode' => 'shared',
                'teams' => ['Team A', 'Team B'],
                'playlistId' => $playlist->getId(),
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_CREATED);
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertArrayHasKey('id', $response);
        $this->assertArrayHasKey('name', $response);
        $this->assertSame('My Test Blind Test', $response['name']);
        $this->assertSame('created', $response['status']);
    }

    public function testCreateBlindTestRequiresMinTracks(): void
    {
        $user = $this->createPremiumUser('bt-mintracks@bt-test.app');
        $jwt = $this->createJwt($user);

        // Create 2 vinyls with Deezer preview (1 track each) — total 2 rounds < 3 minimum
        $vinyl1 = $this->createVinylWithDeezerTrack($user, 'Vinyl 1', 'Artist 1');
        $vinyl2 = $this->createVinylWithDeezerTrack($user, 'Vinyl 2', 'Artist 2');

        $this->client->request(
            'POST',
            '/api/blind-tests',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'name' => 'Too Few Tracks',
                'gameMode' => 'shared',
                'vinylIds' => [$vinyl1->getId(), $vinyl2->getId()],
                // 2 vinyls × 1 track each = 2 rounds < 3 minimum
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('creation_failed', $response['error']);
    }

    public function testCreateBlindTestRequiresPremium(): void
    {
        $user = $this->createUser('bt-free@bt-test.app');
        $jwt = $this->createJwt($user);
        $playlist = $this->createTestPlaylist();

        $this->client->request(
            'POST',
            '/api/blind-tests',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'name' => 'Unauthorized Blind Test',
                'playlistId' => $playlist->getId(),
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_FORBIDDEN);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('feature_restricted', $response['error']);
    }

    public function testCreateBlindTestWithVinylsHavingDeezerPreview(): void
    {
        $user = $this->createPremiumUser('bt-vinyl@bt-test.app');
        $jwt = $this->createJwt($user);

        // 3 vinyls with Deezer preview (1 track each) = 3 rounds minimum required
        $vinyl1 = $this->createVinylWithDeezerTrack($user, 'Vinyl With Preview 1', 'Artist A');
        $vinyl2 = $this->createVinylWithDeezerTrack($user, 'Vinyl With Preview 2', 'Artist B');
        $vinyl3 = $this->createVinylWithDeezerTrack($user, 'Vinyl With Preview 3', 'Artist C');

        $this->client->request(
            'POST',
            '/api/blind-tests',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'name' => 'Vinyl Blind Test',
                'gameMode' => 'shared',
                'vinylIds' => [$vinyl1->getId(), $vinyl2->getId(), $vinyl3->getId()],
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_CREATED);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('Vinyl Blind Test', $response['name']);
    }

    // =========================================================================
    // LIST BLIND TESTS
    // =========================================================================

    public function testListUserBlindTests(): void
    {
        $user = $this->createPremiumUser('bt-list@bt-test.app');
        $jwt = $this->createJwt($user);

        $this->createBlindTestDirectly($user, 'BT One');
        $this->createBlindTestDirectly($user, 'BT Two');

        $this->client->request('GET', '/api/blind-tests', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertIsArray($response);
        $this->assertCount(2, $response);
    }

    public function testListBlindTestsReturnsEmptyForNewUser(): void
    {
        $user = $this->createPremiumUser('bt-empty@bt-test.app');
        $jwt = $this->createJwt($user);

        $this->client->request('GET', '/api/blind-tests', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertIsArray($response);
        $this->assertEmpty($response);
    }

    // =========================================================================
    // GET BLIND TEST BY ID
    // =========================================================================

    public function testGetBlindTestByIdReturnsConfig(): void
    {
        $user = $this->createPremiumUser('bt-show@bt-test.app');
        $jwt = $this->createJwt($user);

        $blindTest = $this->createBlindTestDirectly($user, 'My Blind Test Config');

        $this->client->request('GET', '/api/blind-tests/'.$blindTest->getId(), [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('My Blind Test Config', $response['name']);
        $this->assertSame('created', $response['status']);
        $this->assertArrayHasKey('rounds', $response);
        $this->assertArrayHasKey('shareToken', $response);
    }

    public function testGetBlindTestReturns404ForUnknown(): void
    {
        $user = $this->createPremiumUser('bt-404@bt-test.app');
        $jwt = $this->createJwt($user);

        $this->client->request('GET', '/api/blind-tests/999999', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    // =========================================================================
    // START GAME
    // =========================================================================

    public function testStartGameSetsStatusInProgress(): void
    {
        $user = $this->createPremiumUser('bt-start@bt-test.app');
        $jwt = $this->createJwt($user);

        $blindTest = $this->createBlindTestDirectly($user, 'Start Game Test');

        $this->client->request('PATCH', '/api/blind-tests/'.$blindTest->getId().'/start', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('in_progress', $response['status']);
        $this->assertGreaterThan(0, $response['currentRound']);
    }

    // =========================================================================
    // FINISH GAME
    // =========================================================================

    public function testFinishGamePersistsResults(): void
    {
        $user = $this->createPremiumUser('bt-finish@bt-test.app');
        $jwt = $this->createJwt($user);

        $blindTest = $this->createBlindTestDirectly($user, 'Finish Game Test');

        // Start first
        $this->client->request('PATCH', '/api/blind-tests/'.$blindTest->getId().'/start', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);
        $this->assertResponseIsSuccessful();

        // Then finish
        $this->client->request('PATCH', '/api/blind-tests/'.$blindTest->getId().'/finish', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('finished', $response['status']);

        // Verify in DB
        $this->entityManager->clear();
        $updated = $this->entityManager->getRepository(BlindTest::class)->find($blindTest->getId());
        $this->assertTrue($updated->isFinished());
    }

    // =========================================================================
    // SHARE LINK / PUBLIC VIEW
    // =========================================================================

    public function testShareLinkGeneratesPublicUrl(): void
    {
        $user = $this->createPremiumUser('bt-share@bt-test.app');
        $jwt = $this->createJwt($user);

        $blindTest = $this->createBlindTestDirectly($user, 'Shareable Blind Test');

        $this->client->request('GET', '/api/blind-tests/'.$blindTest->getId(), [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertArrayHasKey('shareToken', $response);
        $this->assertNotNull($response['shareToken']);

        // Public endpoint accessible without auth
        $this->client->request('GET', '/api/blind-tests/public/'.$response['shareToken']);
        $this->assertResponseIsSuccessful();
    }

    // =========================================================================
    // DELETE BLIND TEST
    // =========================================================================

    public function testDeleteBlindTest(): void
    {
        $user = $this->createPremiumUser('bt-delete@bt-test.app');
        $jwt = $this->createJwt($user);

        $blindTest = $this->createBlindTestDirectly($user, 'BT To Delete');
        $btId = $blindTest->getId();

        $this->client->request('DELETE', '/api/blind-tests/'.$btId, [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NO_CONTENT);

        $this->client->request('GET', '/api/blind-tests/'.$btId, [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);
        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private function createUser(string $email): User
    {
        $container = static::getContainer();
        $hasher = $container->get(UserPasswordHasherInterface::class);

        $user = new User();
        $user->setEmail($email);
        $user->setPassword($hasher->hashPassword($user, 'Password123!'));
        $user->setAcceptedTermsAt(new DateTimeImmutable());
        $user->setAcceptedPrivacyAt(new DateTimeImmutable());

        $this->entityManager->persist($user);
        $this->entityManager->flush();

        return $user;
    }

    private function createPremiumUser(string $email): User
    {
        $user = $this->createUser($email);
        $user->setSubscriptionTier(SubscriptionTier::PREMIUM);
        $this->entityManager->flush();

        return $user;
    }

    private function createJwt(User $user): string
    {
        return static::getContainer()->get(JWTTokenManagerInterface::class)->create($user);
    }

    /**
     * Create a vinyl with at least one track having a Deezer preview URL.
     * This allows the vinyl to be used in blind tests without Deezer API calls.
     */
    private function createVinylWithDeezerTrack(User $user, string $title, string $artist): Vinyl
    {
        $vinyl = new Vinyl();
        $vinyl->setUser($user);
        $vinyl->setTitle($title);
        $vinyl->setArtist($artist);
        $vinyl->setStatus(RecordStatus::OWNED);

        $track = new Track();
        $track->setPosition('A1');
        $track->setTitle('Test Track');
        $track->setDeezerPreviewUrl('https://cdns-preview-test.dzcdn.net/test-preview.mp3');
        $vinyl->addTrack($track);

        $this->entityManager->persist($vinyl);
        $this->entityManager->persist($track);
        $this->entityManager->flush();

        // Refresh the vinyl so the service sees the tracks already loaded (avoids N+1 lazy issues).
        // We do NOT clear the full identity map here to keep the User entity managed across
        // multiple calls to this method in the same test.
        $this->entityManager->refresh($vinyl);

        return $vinyl;
    }

    /**
     * Create a blind test directly in DB via BlindTestService using a playlist.
     */
    private function createBlindTestDirectly(User $user, string $name): BlindTest
    {
        $blindTestService = static::getContainer()->get(\App\Service\BlindTestService::class);
        $playlist = $this->createTestPlaylist();

        return $blindTestService->createBlindTest(
            $user,
            $name,
            [],
            ['Team A', 'Team B'],
            \App\Enum\BlindTestGameMode::SHARED,
            null,
            $playlist->getId(),
        );
    }

    /**
     * Create an active BlindTestPlaylist with 3 tracks (minimum required for blind test creation).
     */
    private function createTestPlaylist(): BlindTestPlaylist
    {
        $playlist = new BlindTestPlaylist();
        $playlist->setName('Test Playlist');
        $playlist->setTracks([
            [
                'title' => 'Bohemian Rhapsody',
                'artist' => 'Queen',
                'audioUrl' => 'https://cdns-preview-test.dzcdn.net/track1.mp3',
            ],
            [
                'title' => 'Stairway to Heaven',
                'artist' => 'Led Zeppelin',
                'audioUrl' => 'https://cdns-preview-test.dzcdn.net/track2.mp3',
            ],
            [
                'title' => 'Hotel California',
                'artist' => 'Eagles',
                'audioUrl' => 'https://cdns-preview-test.dzcdn.net/track3.mp3',
            ],
        ]);
        $playlist->setActive(true);

        $this->entityManager->persist($playlist);
        $this->entityManager->flush();

        return $playlist;
    }
}
