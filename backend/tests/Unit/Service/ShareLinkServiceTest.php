<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\DTO\Request\CreateShareLinkRequest;
use App\Entity\ShareLink;
use App\Entity\User;
use App\Enum\ShareLinkType;
use App\Enum\ShareScope;
use App\Repository\ShareLinkRepository;
use App\Service\ShareLinkService;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

class ShareLinkServiceTest extends TestCase
{
    private ShareLinkService $service;

    private MockObject&ShareLinkRepository $repository;

    private MockObject&EntityManagerInterface $entityManager;

    protected function setUp(): void
    {
        $this->repository = $this->createMock(ShareLinkRepository::class);
        $this->entityManager = $this->createMock(EntityManagerInterface::class);

        $this->service = new ShareLinkService(
            $this->repository,
            $this->entityManager,
        );
    }

    public function testCreatePermanentShareLink(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        $request = new CreateShareLinkRequest(
            type: 'PERMANENT',
            scope: 'ALL',
        );

        $this->repository->expects($this->once())
            ->method('save')
            ->with(
                $this->isInstanceOf(ShareLink::class),
                $this->equalTo(true),
            );

        $shareLink = $this->service->createShareLink($user, $request);

        $this->assertSame($user, $shareLink->getUser());
        $this->assertSame(ShareLinkType::PERMANENT, $shareLink->getType());
        $this->assertSame(ShareScope::ALL, $shareLink->getScope());
        $this->assertNull($shareLink->getExpiresAt());
        $this->assertTrue($shareLink->isActive());
        $this->assertNotEmpty($shareLink->getToken());
    }

    public function testCreateTemporaryShareLinkWithExpiration(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        $request = new CreateShareLinkRequest(
            type: 'TEMPORARY',
            scope: 'COLLECTION',
            expiresIn: 3600, // 1 hour
        );

        $this->repository->expects($this->once())
            ->method('save');

        $shareLink = $this->service->createShareLink($user, $request);

        $this->assertSame(ShareLinkType::TEMPORARY, $shareLink->getType());
        $this->assertSame(ShareScope::COLLECTION, $shareLink->getScope());
        $this->assertNotNull($shareLink->getExpiresAt());

        // Expiration should be approximately 1 hour from now
        $expectedExpiration = (new DateTimeImmutable())->modify('+1 hour');
        $diff = abs($shareLink->getExpiresAt()->getTimestamp() - $expectedExpiration->getTimestamp());
        $this->assertLessThan(5, $diff); // Allow 5 seconds tolerance
    }

    public function testCreateTemporaryShareLinkWithDefaultExpiration(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        $request = new CreateShareLinkRequest(
            type: 'TEMPORARY',
            scope: 'WISHLIST',
            expiresIn: null, // No explicit expiration
        );

        $this->repository->expects($this->once())
            ->method('save');

        $shareLink = $this->service->createShareLink($user, $request);

        $this->assertSame(ShareScope::WISHLIST, $shareLink->getScope());
        $this->assertNotNull($shareLink->getExpiresAt());

        // Default should be 7 days
        $expectedExpiration = (new DateTimeImmutable())->modify('+7 days');
        $diff = abs($shareLink->getExpiresAt()->getTimestamp() - $expectedExpiration->getTimestamp());
        $this->assertLessThan(5, $diff);
    }

    public function testRevokeShareLink(): void
    {
        $shareLink = new ShareLink();
        $this->assertTrue($shareLink->isActive());

        $this->entityManager->expects($this->once())
            ->method('flush');

        $this->service->revokeShareLink($shareLink);

        $this->assertFalse($shareLink->isActive());
    }

    public function testDeleteShareLink(): void
    {
        $shareLink = new ShareLink();

        $this->repository->expects($this->once())
            ->method('remove')
            ->with($shareLink, true);

        $this->service->deleteShareLink($shareLink);
    }

    public function testIncrementViewCount(): void
    {
        $shareLink = new ShareLink();
        $initialCount = $shareLink->getViewCount();

        $this->entityManager->expects($this->once())
            ->method('flush');

        $this->service->incrementViewCount($shareLink);

        $this->assertSame($initialCount + 1, $shareLink->getViewCount());
    }

    public function testGetValidShareLink(): void
    {
        $shareLink = new ShareLink();
        $token = $shareLink->getToken();

        $this->repository->expects($this->once())
            ->method('findValidByToken')
            ->with($token)
            ->willReturn($shareLink);

        $result = $this->service->getValidShareLink($token);

        $this->assertSame($shareLink, $result);
    }

    public function testGetValidShareLinkReturnsNullForInvalid(): void
    {
        $this->repository->expects($this->once())
            ->method('findValidByToken')
            ->with('invalid-token')
            ->willReturn(null);

        $result = $this->service->getValidShareLink('invalid-token');

        $this->assertNull($result);
    }
}
