<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use App\Repository\VinylRepository;
use App\Service\DiscogsOAuthService;
use App\Service\RecommendationService;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use ReflectionClass;
use RuntimeException;
use Symfony\Contracts\Cache\CacheInterface;
use Symfony\Contracts\Cache\ItemInterface;

class RecommendationServiceTest extends TestCase
{
    private RecommendationService $recommendationService;

    private MockObject&VinylRepository $vinylRepository;

    private MockObject&DiscogsOAuthService $discogsService;

    private MockObject&CacheInterface $cache;

    private MockObject&LoggerInterface $logger;

    protected function setUp(): void
    {
        $this->vinylRepository = $this->createMock(VinylRepository::class);
        $this->discogsService = $this->createMock(DiscogsOAuthService::class);
        $this->cache = $this->createMock(CacheInterface::class);
        $this->logger = $this->createMock(LoggerInterface::class);

        $this->recommendationService = new RecommendationService(
            $this->vinylRepository,
            $this->discogsService,
            $this->cache,
            $this->logger,
        );
    }

    public function testGetRecommendationsWithEmptyCollection(): void
    {
        $user = $this->createUser(1);

        // Mock cache to execute the callback
        $this->cache->expects($this->once())
            ->method('get')
            ->willReturnCallback(function ($key, $callback) {
                $item = $this->createMock(ItemInterface::class);
                $item->expects($this->once())->method('expiresAfter')->with(3600);

                return $callback($item);
            });

        // Empty collection
        $this->vinylRepository->expects($this->once())
            ->method('findAllByUser')
            ->with($user, RecordStatus::OWNED)
            ->willReturn([]);

        $recommendations = $this->recommendationService->getRecommendations($user);

        $this->assertIsArray($recommendations);
        $this->assertEmpty($recommendations);
    }

    public function testGetRecommendationsWithCachedResults(): void
    {
        $user = $this->createUser(1);

        $cachedRecommendations = [
            [
                'discogsId' => 12345,
                'score' => 8.5,
                'reason' => 'Basé sur votre goût pour le Rock',
                'data' => ['title' => 'Test Album'],
            ],
        ];

        // Mock cache to return cached data without calling callback
        $this->cache->expects($this->once())
            ->method('get')
            ->with('recommendations_user_1')
            ->willReturn($cachedRecommendations);

        // Repository should not be called if cache is hit
        $this->vinylRepository->expects($this->never())
            ->method('findAllByUser');

        $recommendations = $this->recommendationService->getRecommendations($user);

        $this->assertSame($cachedRecommendations, $recommendations);
    }

    public function testGetRecommendationsGeneratesFromUserProfile(): void
    {
        $user = $this->createUser(1);

        // Mock cache to execute the callback
        $this->cache->expects($this->once())
            ->method('get')
            ->willReturnCallback(function ($key, $callback) {
                $item = $this->createMock(ItemInterface::class);
                $item->expects($this->once())->method('expiresAfter')->with(3600);

                return $callback($item);
            });

        // Mock user collection with Rock vinyls
        $vinyls = [
            $this->createVinyl(1, 'Abbey Road', 'The Beatles', 1969, 'Rock'),
            $this->createVinyl(2, 'Led Zeppelin IV', 'Led Zeppelin', 1971, 'Rock'),
            $this->createVinyl(3, 'Dark Side of the Moon', 'Pink Floyd', 1973, 'Progressive Rock'),
        ];

        $this->vinylRepository->expects($this->atLeastOnce())
            ->method('findAllByUser')
            ->willReturn($vinyls);

        // Mock Discogs search results
        $this->discogsService->expects($this->any())
            ->method('makeAuthenticatedRequest')
            ->willReturn([
                'results' => [
                    [
                        'id' => 99999,
                        'title' => 'Recommended Album',
                        'artist' => 'New Artist',
                        'year' => 1975,
                        'genre' => ['Rock'],
                    ],
                ],
            ]);

        $this->vinylRepository->expects($this->any())
            ->method('createQueryBuilder')
            ->willReturn($this->createMockQueryBuilder([]));

        $recommendations = $this->recommendationService->getRecommendations($user, 20);

        $this->assertIsArray($recommendations);
        // Should have recommendations based on Rock genre
        $this->assertNotEmpty($recommendations);
    }

    public function testGetRecommendationsHandlesErrors(): void
    {
        $user = $this->createUser(1);

        // Mock cache to execute the callback
        $this->cache->expects($this->once())
            ->method('get')
            ->willReturnCallback(function ($key, $callback) {
                $item = $this->createMock(ItemInterface::class);
                $item->expects($this->once())->method('expiresAfter')->with(3600);

                return $callback($item);
            });

        // Simulate an error during recommendations generation
        $this->vinylRepository->expects($this->once())
            ->method('findAllByUser')
            ->willThrowException(new RuntimeException('Database error'));

        // Logger should log the error
        $this->logger->expects($this->once())
            ->method('error')
            ->with(
                'RecommendationService: Failed to generate recommendations',
                $this->arrayHasKey('error'),
            );

        $recommendations = $this->recommendationService->getRecommendations($user);

        // Should return empty array on error
        $this->assertIsArray($recommendations);
        $this->assertEmpty($recommendations);
    }

    public function testGetRecommendationsLimitsResults(): void
    {
        $user = $this->createUser(1);
        $limit = 5;

        // Mock cache to execute the callback
        $this->cache->expects($this->once())
            ->method('get')
            ->willReturnCallback(function ($key, $callback) {
                $item = $this->createMock(ItemInterface::class);

                return $callback($item);
            });

        $vinyls = [
            $this->createVinyl(1, 'Album 1', 'Artist 1', 2020, 'Jazz'),
            $this->createVinyl(2, 'Album 2', 'Artist 2', 2021, 'Jazz'),
        ];

        $this->vinylRepository->expects($this->atLeastOnce())
            ->method('findAllByUser')
            ->willReturn($vinyls);

        // Mock many Discogs results
        $manyResults = [];
        for ($i = 1; $i <= 20; ++$i) {
            $manyResults[] = [
                'id' => 10000 + $i,
                'title' => "Album $i",
                'genre' => ['Jazz'],
                'year' => 2020,
            ];
        }

        $this->discogsService->expects($this->any())
            ->method('makeAuthenticatedRequest')
            ->willReturn(['results' => $manyResults]);

        $this->vinylRepository->expects($this->any())
            ->method('createQueryBuilder')
            ->willReturn($this->createMockQueryBuilder([]));

        $recommendations = $this->recommendationService->getRecommendations($user, $limit);

        // Should not exceed limit
        $this->assertLessThanOrEqual($limit, \count($recommendations));
    }

    private function createUser(int $id): User
    {
        $user = new User();
        $reflection = new ReflectionClass($user);
        $property = $reflection->getProperty('id');
        $property->setAccessible(true);
        $property->setValue($user, $id);

        $user->setEmail("user{$id}@test.com");
        $user->setPassword('hashed_password');

        return $user;
    }

    private function createVinyl(int $id, string $title, string $artist, int $year, string $genre): Vinyl
    {
        $vinyl = new Vinyl();
        $reflection = new ReflectionClass($vinyl);
        $property = $reflection->getProperty('id');
        $property->setAccessible(true);
        $property->setValue($vinyl, $id);

        $vinyl->setTitle($title);
        $vinyl->setArtist($artist);
        $vinyl->setYear($year);
        $vinyl->setGenre($genre);
        $vinyl->setStatus(RecordStatus::OWNED);

        return $vinyl;
    }

    private function createMockQueryBuilder(array $results): MockObject
    {
        $qb = $this->getMockBuilder(\Doctrine\ORM\QueryBuilder::class)
            ->disableOriginalConstructor()
            ->getMock();

        $query = $this->getMockBuilder(\Doctrine\ORM\Query::class)
            ->disableOriginalConstructor()
            ->onlyMethods(['getResult'])
            ->getMock();

        $query->method('getResult')->willReturn($results);

        $qb->method('select')->willReturnSelf();
        $qb->method('where')->willReturnSelf();
        $qb->method('andWhere')->willReturnSelf();
        $qb->method('setParameter')->willReturnSelf();
        $qb->method('groupBy')->willReturnSelf();
        $qb->method('having')->willReturnSelf();
        $qb->method('setMaxResults')->willReturnSelf();
        $qb->method('getQuery')->willReturn($query);

        return $qb;
    }
}
