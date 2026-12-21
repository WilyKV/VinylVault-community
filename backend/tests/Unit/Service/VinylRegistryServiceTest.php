<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Repository\Registry\VinylRecordRepository;
use App\Service\VinylRegistryService;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\QueryBuilder;
use Exception;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use RuntimeException;
use Throwable;

class VinylRegistryServiceTest extends TestCase
{
    private VinylRegistryService $vinylRegistryService;

    private MockObject&EntityManagerInterface $registryEntityManager;

    private MockObject&VinylRecordRepository $vinylRecordRepository;

    private MockObject&LoggerInterface $logger;

    protected function setUp(): void
    {
        $this->registryEntityManager = $this->createMock(EntityManagerInterface::class);
        $this->vinylRecordRepository = $this->createMock(VinylRecordRepository::class);
        $this->logger = $this->createMock(LoggerInterface::class);

        $this->vinylRegistryService = new VinylRegistryService(
            $this->registryEntityManager,
            $this->vinylRecordRepository,
            $this->logger,
        );
    }

    public function testRecordScanSuccessfully(): void
    {
        $discogsData = [
            'id' => 12345,
            'title' => 'Abbey Road',
            'artist' => 'The Beatles',
            'year' => 1969,
        ];

        $this->vinylRecordRepository->expects($this->once())
            ->method('upsertFromDiscogs')
            ->with($discogsData);

        $this->logger->expects($this->once())
            ->method('info')
            ->with(
                'VinylRegistryService: Recorded scan',
                $this->callback(static function ($context) {
                    return 12345 === $context['discogs_id'] && 'Abbey Road' === $context['title'];
                }),
            );

        $this->vinylRegistryService->recordScan($discogsData);
    }

    public function testRecordScanWithoutDiscogsId(): void
    {
        $discogsData = [
            'title' => 'Unknown Album',
            'artist' => 'Unknown Artist',
        ];

        // Should still work with only title
        $this->vinylRecordRepository->expects($this->once())
            ->method('upsertFromDiscogs')
            ->with($discogsData);

        $this->logger->expects($this->once())
            ->method('info')
            ->with(
                'VinylRegistryService: Recorded scan',
                $this->callback(static function ($context) {
                    return null === $context['discogs_id'] && 'Unknown Album' === $context['title'];
                }),
            );

        $this->vinylRegistryService->recordScan($discogsData);
    }

    public function testRecordScanSkipsEmptyData(): void
    {
        $discogsData = [
            'artist' => 'Some Artist',
            // No id or title
        ];

        $this->vinylRecordRepository->expects($this->never())
            ->method('upsertFromDiscogs');

        $this->logger->expects($this->once())
            ->method('debug')
            ->with('VinylRegistryService: No Discogs ID or title, skipping');

        $this->vinylRegistryService->recordScan($discogsData);
    }

    public function testRecordScanHandlesErrors(): void
    {
        $discogsData = [
            'id' => 12345,
            'title' => 'Test Album',
        ];

        $exception = new RuntimeException('Database connection error');

        $this->vinylRecordRepository->expects($this->once())
            ->method('upsertFromDiscogs')
            ->willThrowException($exception);

        // Error should be logged, not propagated
        $this->logger->expects($this->once())
            ->method('error')
            ->with(
                'VinylRegistryService: Failed to record scan',
                $this->callback(static function ($context) use ($discogsData) {
                    return 'Database connection error' === $context['error']
                        && $context['discogs_data'] === $discogsData;
                }),
            );

        // Should not throw exception (fire-and-forget)
        $this->vinylRegistryService->recordScan($discogsData);
    }

    public function testGetStatsSuccessfully(): void
    {
        $totalQuery = $this->getMockBuilder(\Doctrine\ORM\Query::class)
            ->disableOriginalConstructor()
            ->onlyMethods(['getSingleScalarResult'])
            ->getMock();
        $totalQuery->expects($this->once())
            ->method('getSingleScalarResult')
            ->willReturn(150);

        $scansQuery = $this->getMockBuilder(\Doctrine\ORM\Query::class)
            ->disableOriginalConstructor()
            ->onlyMethods(['getSingleScalarResult'])
            ->getMock();
        $scansQuery->expects($this->once())
            ->method('getSingleScalarResult')
            ->willReturn(500);

        $totalQb = $this->createMock(QueryBuilder::class);
        $totalQb->method('select')->willReturnSelf();
        $totalQb->method('from')->willReturnSelf();
        $totalQb->method('getQuery')->willReturn($totalQuery);

        $scansQb = $this->createMock(QueryBuilder::class);
        $scansQb->method('select')->willReturnSelf();
        $scansQb->method('from')->willReturnSelf();
        $scansQb->method('getQuery')->willReturn($scansQuery);

        $this->registryEntityManager->expects($this->exactly(2))
            ->method('createQueryBuilder')
            ->willReturnOnConsecutiveCalls($totalQb, $scansQb);

        $stats = $this->vinylRegistryService->getStats();

        $this->assertSame(150, $stats['total_records']);
        $this->assertSame(500, $stats['total_scans']);
    }

    public function testGetStatsHandlesErrors(): void
    {
        $qb = $this->createMock(QueryBuilder::class);
        $qb->method('select')->willReturnSelf();
        $qb->method('from')->willReturnSelf();
        $qb->method('getQuery')->willThrowException(new RuntimeException('Database error'));

        $this->registryEntityManager->expects($this->once())
            ->method('createQueryBuilder')
            ->willReturn($qb);

        $this->logger->expects($this->once())
            ->method('error')
            ->with(
                'VinylRegistryService: Failed to get stats',
                $this->callback(static function ($context) {
                    return 'Database error' === $context['error'];
                }),
            );

        $stats = $this->vinylRegistryService->getStats();

        // Should return default values on error
        $this->assertSame(0, $stats['total_records']);
        $this->assertSame(0, $stats['total_scans']);
    }

    public function testRecordScanIsFireAndForgetPattern(): void
    {
        $discogsData = [
            'id' => 12345,
            'title' => 'Test',
        ];

        // Even if repository throws exception, method should not propagate it
        $this->vinylRecordRepository->method('upsertFromDiscogs')
            ->willThrowException(new Exception('Critical error'));

        // Should not throw
        try {
            $this->vinylRegistryService->recordScan($discogsData);
            $this->assertTrue(true); // Test passes if no exception thrown
        } catch (Throwable $e) {
            $this->fail('recordScan should not propagate exceptions');
        }
    }
}
