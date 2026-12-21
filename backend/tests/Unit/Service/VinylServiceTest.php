<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\DTO\Request\CreateVinylRequest;
use App\DTO\Request\UpdateVinylRequest;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use App\Repository\VinylRepository;
use App\Service\CommunityVinylService;
use App\Service\PreviewQueue;
use App\Service\StatsService;
use App\Service\VinylRegistryService;
use App\Service\VinylService;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use Symfony\Contracts\Cache\CacheInterface;

class VinylServiceTest extends TestCase
{
    private VinylService $vinylService;

    private MockObject&VinylRepository $vinylRepository;

    private MockObject&EntityManagerInterface $entityManager;

    private MockObject&CommunityVinylService $communityVinylService;

    protected function setUp(): void
    {
        $this->vinylRepository = $this->createMock(VinylRepository::class);
        $this->entityManager = $this->createMock(EntityManagerInterface::class);
        $this->communityVinylService = $this->createMock(CommunityVinylService::class);

        $this->vinylService = new VinylService(
            $this->vinylRepository,
            $this->entityManager,
            $this->communityVinylService,
            $this->createMock(VinylRegistryService::class),
            $this->createMock(PreviewQueue::class),
            new StatsService($this->vinylRepository, $this->createMock(CacheInterface::class)),
        );
    }

    public function testCreateVinylWithBasicData(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed_password');

        $request = new CreateVinylRequest(
            title: 'Abbey Road',
            artist: 'The Beatles',
            year: 1969,
            label: 'Apple Records',
            genre: 'Rock',
            status: 'OWNED',
        );

        $this->vinylRepository->expects($this->once())
            ->method('save')
            ->with(
                $this->isInstanceOf(Vinyl::class),
                $this->equalTo(true),
            );

        $vinyl = $this->vinylService->createVinyl($user, $request);

        $this->assertSame('Abbey Road', $vinyl->getTitle());
        $this->assertSame('The Beatles', $vinyl->getArtist());
        $this->assertSame(1969, $vinyl->getYear());
        $this->assertSame('Apple Records', $vinyl->getLabel());
        $this->assertSame('Rock', $vinyl->getGenre());
        $this->assertSame(RecordStatus::OWNED, $vinyl->getStatus());
        $this->assertSame($user, $vinyl->getUser());
    }

    public function testCreateVinylWithTracks(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed_password');

        $tracks = [
            ['position' => 'A1', 'title' => 'Come Together', 'duration' => '4:19'],
            ['position' => 'A2', 'title' => 'Something', 'duration' => '3:02'],
        ];

        $request = new CreateVinylRequest(
            title: 'Abbey Road',
            artist: 'The Beatles',
            tracks: $tracks,
        );

        $this->vinylRepository->expects($this->once())
            ->method('save');

        $vinyl = $this->vinylService->createVinyl($user, $request);

        $this->assertCount(2, $vinyl->getTracks());
        $trackArray = $vinyl->getTracks()->toArray();
        $this->assertSame('Come Together', $trackArray[0]->getTitle());
        $this->assertSame('A1', $trackArray[0]->getPosition());
        $this->assertSame('Something', $trackArray[1]->getTitle());
    }

    public function testCreateVinylWithAllFields(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed_password');

        $request = new CreateVinylRequest(
            title: 'Test Album',
            artist: 'Test Artist',
            year: 2020,
            label: 'Test Label',
            genre: 'Electronic',
            coverUrl: 'https://example.com/cover.jpg',
            status: 'WISHLIST',
            condition: 'MINT',
            estimatedPrice: 50.00,
            paidPrice: 30.00,
            notes: 'Test notes',
            rating: 5,
            discogsId: 12345,
        );

        $this->vinylRepository->expects($this->once())
            ->method('save');

        $vinyl = $this->vinylService->createVinyl($user, $request);

        $this->assertSame(RecordStatus::WISHLIST, $vinyl->getStatus());
        $this->assertSame(50.00, $vinyl->getEstimatedPrice());
        $this->assertSame(30.00, $vinyl->getPaidPrice());
        $this->assertSame('Test notes', $vinyl->getNotes());
        $this->assertSame(5, $vinyl->getRating());
        $this->assertSame(12345, $vinyl->getDiscogsId());
    }

    public function testUpdateVinylPartialUpdate(): void
    {
        $vinyl = new Vinyl();
        $vinyl->setTitle('Original Title');
        $vinyl->setArtist('Original Artist');

        $request = new UpdateVinylRequest(
            title: 'Updated Title',
        );

        $this->entityManager->expects($this->once())
            ->method('flush');

        $updatedVinyl = $this->vinylService->updateVinyl($vinyl, $request);

        $this->assertSame('Updated Title', $updatedVinyl->getTitle());
        $this->assertSame('Original Artist', $updatedVinyl->getArtist());
    }

    public function testUpdateVinylReplaceTracks(): void
    {
        $vinyl = new Vinyl();
        $vinyl->setTitle('Test Album');
        $vinyl->setArtist('Test Artist');

        $newTracks = [
            ['position' => 'B1', 'title' => 'New Track 1', 'duration' => '3:00'],
            ['position' => 'B2', 'title' => 'New Track 2', 'duration' => '4:00'],
        ];

        $request = new UpdateVinylRequest(
            tracks: $newTracks,
        );

        $this->entityManager->expects($this->once())
            ->method('flush');

        $updatedVinyl = $this->vinylService->updateVinyl($vinyl, $request);

        $this->assertCount(2, $updatedVinyl->getTracks());
    }

    public function testDeleteVinyl(): void
    {
        $vinyl = new Vinyl();

        $this->vinylRepository->expects($this->once())
            ->method('remove')
            ->with($vinyl, true);

        $this->vinylService->deleteVinyl($vinyl);
    }

    public function testToggleStatusFromOwnedToWishlist(): void
    {
        $vinyl = new Vinyl();
        $vinyl->setTitle('Test');
        $vinyl->setArtist('Test');
        // Default status is OWNED

        $this->entityManager->expects($this->once())
            ->method('flush');

        $this->vinylService->toggleStatus($vinyl);

        $this->assertSame(RecordStatus::WISHLIST, $vinyl->getStatus());
    }

    public function testToggleStatusFromWishlistToOwned(): void
    {
        $vinyl = new Vinyl();
        $vinyl->setTitle('Test');
        $vinyl->setArtist('Test');
        $vinyl->setStatus(RecordStatus::WISHLIST);

        $this->entityManager->expects($this->once())
            ->method('flush');

        $this->vinylService->toggleStatus($vinyl);

        $this->assertSame(RecordStatus::OWNED, $vinyl->getStatus());
    }
}
