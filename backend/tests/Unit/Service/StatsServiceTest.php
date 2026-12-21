<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use App\Enum\VinylCondition;
use App\Repository\VinylRepository;
use App\Service\StatsService;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use Symfony\Contracts\Cache\CacheInterface;
use Symfony\Contracts\Cache\ItemInterface;

class StatsServiceTest extends TestCase
{
    private StatsService $service;

    private MockObject&VinylRepository $vinylRepository;

    private MockObject&CacheInterface $cache;

    protected function setUp(): void
    {
        $this->vinylRepository = $this->createMock(VinylRepository::class);
        $this->cache = $this->createMock(CacheInterface::class);

        // Make cache always call the callback immediately (no actual caching in tests)
        $this->cache->method('get')->willReturnCallback(function (string $key, callable $callback) {
            $item = $this->createMock(ItemInterface::class);

            return $callback($item);
        });

        $this->service = new StatsService($this->vinylRepository, $this->cache);
    }

    public function testGetStatsForUserWithVinyls(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        // Mock counts
        $this->vinylRepository->expects($this->once())
            ->method('countByStatusForUser')
            ->with($user)
            ->willReturn([
                'owned' => 10,
                'wishlist' => 5,
                'total' => 15,
            ]);

        // Mock values
        $this->vinylRepository->expects($this->once())
            ->method('calculateValuesForUser')
            ->with($user)
            ->willReturn([
                'totalValue' => 500.00,
                'totalSpent' => 300.00,
                'profit' => 200.00,
            ]);

        // Mock genre distribution
        $this->vinylRepository->expects($this->once())
            ->method('getGenreDistributionForUser')
            ->with($user, RecordStatus::OWNED)
            ->willReturn([
                'Rock' => 5,
                'Jazz' => 3,
                'Electronic' => 2,
            ]);

        // Mock vinyls for condition distribution
        $vinyls = [];
        for ($i = 0; $i < 3; ++$i) {
            $vinyl = new Vinyl();
            $vinyl->setTitle('Test '.$i);
            $vinyl->setArtist('Artist');
            $vinyl->setCondition(VinylCondition::MINT);
            $vinyls[] = $vinyl;
        }

        $this->vinylRepository->expects($this->once())->method('findAllByUser')->with($user, RecordStatus::WISHLIST)->willReturn([]);
        $this->vinylRepository->expects($this->once())
            ->method('findAllByUserWithTracks')
            ->willReturnCallback(static function (User $u, RecordStatus $status) use ($vinyls) {
                return RecordStatus::OWNED === $status ? $vinyls : [];
            });

        $stats = $this->service->getStatsForUser($user);

        $this->assertSame(10, $stats->totalCount);
        $this->assertSame(5, $stats->wishlistCount);
        $this->assertSame(500.00, $stats->totalValue);
        $this->assertSame(300.00, $stats->totalSpent);
        $this->assertSame(200.00, $stats->profit);
        $this->assertCount(3, $stats->topGenres);
        $this->assertSame('Rock', $stats->topGenres[0]['name']);
        $this->assertSame(5, $stats->topGenres[0]['count']);
    }

    public function testGetStatsForUserWithEmptyCollection(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        $this->vinylRepository->expects($this->once())
            ->method('countByStatusForUser')
            ->willReturn([
                'owned' => 0,
                'wishlist' => 0,
                'total' => 0,
            ]);

        $this->vinylRepository->expects($this->once())
            ->method('calculateValuesForUser')
            ->willReturn([
                'totalValue' => 0.0,
                'totalSpent' => 0.0,
                'profit' => 0.0,
            ]);

        $this->vinylRepository->expects($this->once())
            ->method('getGenreDistributionForUser')
            ->willReturn([]);

        $this->vinylRepository->expects($this->once())->method('findAllByUser')->with($user, RecordStatus::WISHLIST)->willReturn([]);
        $this->vinylRepository->expects($this->once())
            ->method('findAllByUserWithTracks')
            ->willReturn([]);

        $stats = $this->service->getStatsForUser($user);

        $this->assertSame(0, $stats->totalCount);
        $this->assertSame(0, $stats->wishlistCount);
        $this->assertSame(0.0, $stats->totalValue);
        $this->assertEmpty($stats->topGenres);
    }

    public function testTopGenresLimitedToFive(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        $this->vinylRepository->method('countByStatusForUser')
            ->willReturn(['owned' => 20, 'wishlist' => 0, 'total' => 20]);

        $this->vinylRepository->method('calculateValuesForUser')
            ->willReturn(['totalValue' => 0.0, 'totalSpent' => 0.0, 'profit' => 0.0]);

        // Return more than 5 genres
        $this->vinylRepository->method('getGenreDistributionForUser')
            ->willReturn([
                'Rock' => 10,
                'Jazz' => 8,
                'Electronic' => 6,
                'Classical' => 4,
                'Hip-Hop' => 3,
                'Folk' => 2,
                'Reggae' => 1,
            ]);

        $this->vinylRepository->method('findAllByUserWithTracks')
            ->willReturn([]);

        $stats = $this->service->getStatsForUser($user);

        $this->assertCount(5, $stats->topGenres);
        $this->assertSame('Rock', $stats->topGenres[0]['name']);
        $this->assertSame('Hip-Hop', $stats->topGenres[4]['name']);
    }
}
