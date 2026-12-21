<?php

declare(strict_types=1);

namespace App\Tests\Functional\Api;

use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use App\Service\StatsService;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Functional test suite for StatsController.
 * Covers: stats aggregation, user isolation, cache consistency, top artists.
 * JWT tampering and 401 are handled by SecurityTest.
 */
final class StatsControllerTest extends WebTestCase
{
    private KernelBrowser $client;

    private EntityManagerInterface $entityManager;

    private StatsService $statsService;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $container = static::getContainer();
        $this->entityManager = $container->get(EntityManagerInterface::class);
        $this->statsService = $container->get(StatsService::class);

        $connection = $this->entityManager->getConnection();
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=0');
        $connection->executeStatement('TRUNCATE TABLE audit_log');
        $connection->executeStatement('TRUNCATE TABLE refresh_token');
        $connection->executeStatement('TRUNCATE TABLE blind_test_round');
        $connection->executeStatement('TRUNCATE TABLE blind_test_creation_log');
        $connection->executeStatement('TRUNCATE TABLE blind_test');
        $connection->executeStatement('TRUNCATE TABLE track');
        $connection->executeStatement('TRUNCATE TABLE vinyl');
        $connection->executeStatement('TRUNCATE TABLE share_link');
        $connection->executeStatement('TRUNCATE TABLE `user`');
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=1');
    }

    // =========================================================================
    // STATS STRUCTURE
    // =========================================================================

    public function testGetStatsReturnsAggregateForUser(): void
    {
        $user = $this->createUser('stats@stats-test.app');
        $jwt = $this->createJwt($user);

        $this->createVinyl($user, 'Abbey Road', 'The Beatles');
        $this->createVinyl($user, 'Kind of Blue', 'Miles Davis');
        $this->createVinyl($user, 'Nevermind', 'Nirvana');
        $this->statsService->invalidateStatsCache($user);

        $this->client->request('GET', '/api/stats', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertArrayHasKey('totalCount', $response);
        $this->assertArrayHasKey('wishlistCount', $response);
        $this->assertArrayHasKey('topGenres', $response);
        $this->assertArrayHasKey('conditionDistribution', $response);
        $this->assertArrayHasKey('topArtists', $response);
        $this->assertArrayHasKey('financialLevel', $response);

        $this->assertSame(3, $response['totalCount']);
        $this->assertSame(0, $response['wishlistCount']);
    }

    // =========================================================================
    // USER ISOLATION
    // =========================================================================

    public function testGetStatsScopedToUserOnly(): void
    {
        $userA = $this->createUser('usera@stats-test.app');
        $userB = $this->createUser('userb@stats-test.app');

        $jwtA = $this->createJwt($userA);
        $jwtB = $this->createJwt($userB);

        // User A has 3 vinyls
        $this->createVinyl($userA, 'Abbey Road', 'The Beatles');
        $this->createVinyl($userA, 'Kind of Blue', 'Miles Davis');
        $this->createVinyl($userA, 'Nevermind', 'Nirvana');
        $this->statsService->invalidateStatsCache($userA);

        // User B has 5 vinyls
        for ($i = 1; $i <= 5; ++$i) {
            $this->createVinyl($userB, 'Album '.$i, 'Artist '.$i);
        }
        $this->statsService->invalidateStatsCache($userB);

        $this->client->request('GET', '/api/stats', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwtA,
        ]);
        $responseA = json_decode($this->client->getResponse()->getContent(), true);

        $this->client->request('GET', '/api/stats', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwtB,
        ]);
        $responseB = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame(3, $responseA['totalCount'], 'User A should see 3 vinyls');
        $this->assertSame(5, $responseB['totalCount'], 'User B should see 5 vinyls');
    }

    // =========================================================================
    // CACHE CONSISTENCY
    // =========================================================================

    public function testGetStatsCachedReturnsConsistentData(): void
    {
        $user = $this->createUser('cache@stats-test.app');
        $jwt = $this->createJwt($user);

        $this->createVinyl($user, 'Abbey Road', 'The Beatles');
        $this->createVinyl($user, 'Kind of Blue', 'Miles Davis');
        $this->statsService->invalidateStatsCache($user);

        // First request
        $this->client->request('GET', '/api/stats', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);
        $this->assertResponseIsSuccessful();
        $first = json_decode($this->client->getResponse()->getContent(), true);

        // Second request (should return cached data)
        $this->client->request('GET', '/api/stats', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);
        $this->assertResponseIsSuccessful();
        $second = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame($first['totalCount'], $second['totalCount']);
        $this->assertSame($first['wishlistCount'], $second['wishlistCount']);
        $this->assertSame($first['topArtists'], $second['topArtists']);
    }

    // =========================================================================
    // TOP ARTISTS
    // =========================================================================

    public function testGetTrendingArtistsReturnsTopArtists(): void
    {
        $user = $this->createUser('artists@stats-test.app');
        $jwt = $this->createJwt($user);

        // Beatles: 3 vinyls (should rank #1)
        $this->createVinyl($user, 'Abbey Road', 'The Beatles');
        $this->createVinyl($user, 'Let It Be', 'The Beatles');
        $this->createVinyl($user, 'Help!', 'The Beatles');

        // Miles Davis: 2 vinyls (should rank #2)
        $this->createVinyl($user, 'Kind of Blue', 'Miles Davis');
        $this->createVinyl($user, 'Bitches Brew', 'Miles Davis');

        // Single artist
        $this->createVinyl($user, 'Nevermind', 'Nirvana');
        $this->statsService->invalidateStatsCache($user);

        $this->client->request('GET', '/api/stats', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertNotEmpty($response['topArtists']);
        $topArtist = $response['topArtists'][0];
        $this->assertArrayHasKey('name', $topArtist);
        $this->assertArrayHasKey('count', $topArtist);
        $this->assertSame('The Beatles', $topArtist['name']);
        $this->assertSame(3, $topArtist['count']);
    }

    // =========================================================================
    // FREE USER FINANCIAL GATING
    // =========================================================================

    public function testFreeUserHasFinancialLevelNone(): void
    {
        $user = $this->createUser('free@stats-test.app');
        // Free tier by default
        $jwt = $this->createJwt($user);

        $this->createVinyl($user, 'Album', 'Artist');
        $this->statsService->invalidateStatsCache($user);

        $this->client->request('GET', '/api/stats', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('none', $response['financialLevel']);
        $this->assertNull($response['totalValue']);
        $this->assertNull($response['totalSpent']);
        $this->assertNull($response['profit']);
        $this->assertNull($response['avgPrice']);
    }

    // =========================================================================
    // WISHLIST COUNT
    // =========================================================================

    public function testWishlistCountIsDistinctFromOwnedCount(): void
    {
        $user = $this->createUser('wishlist@stats-test.app');
        $jwt = $this->createJwt($user);

        $this->createVinyl($user, 'Owned Album', 'Artist', RecordStatus::OWNED);
        $this->createVinyl($user, 'Wishlist Album 1', 'Artist', RecordStatus::WISHLIST);
        $this->createVinyl($user, 'Wishlist Album 2', 'Artist', RecordStatus::WISHLIST);
        $this->statsService->invalidateStatsCache($user);

        $this->client->request('GET', '/api/stats', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame(1, $response['totalCount']);
        $this->assertSame(2, $response['wishlistCount']);
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private function createUser(string $email, string $plainPassword = 'Password123!'): User
    {
        $container = static::getContainer();
        $hasher = $container->get(UserPasswordHasherInterface::class);

        $user = new User();
        $user->setEmail($email);
        $user->setPassword($hasher->hashPassword($user, $plainPassword));
        $user->setAcceptedTermsAt(new DateTimeImmutable());
        $user->setAcceptedPrivacyAt(new DateTimeImmutable());

        $this->entityManager->persist($user);
        $this->entityManager->flush();

        return $user;
    }

    private function createJwt(User $user): string
    {
        return static::getContainer()->get(JWTTokenManagerInterface::class)->create($user);
    }

    private function createVinyl(
        User $user,
        string $title,
        string $artist,
        RecordStatus $status = RecordStatus::OWNED,
    ): Vinyl {
        $vinyl = new Vinyl();
        $vinyl->setUser($user);
        $vinyl->setTitle($title);
        $vinyl->setArtist($artist);
        $vinyl->setStatus($status);

        $this->entityManager->persist($vinyl);
        $this->entityManager->flush();

        return $vinyl;
    }
}
