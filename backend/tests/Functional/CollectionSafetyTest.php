<?php

declare(strict_types=1);

namespace App\Tests\Functional;

use App\Entity\Track;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Repository\VinylRepository;
use App\Service\DeezerService;
use App\Service\MusicHttpClient;
use App\Service\MusicTraffic;
use App\Service\OutboundBudget;
use App\Service\PreviewQueue;
use App\Service\PublicCollection;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\NullLogger;
use RuntimeException;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

final class CollectionSafetyTest extends KernelTestCase
{
    private EntityManagerInterface $em;

    protected function setUp(): void
    {
        self::bootKernel();
        $this->em = self::getContainer()->get(EntityManagerInterface::class);
        $this->em->getConnection()->beginTransaction();
    }

    protected function tearDown(): void
    {
        $this->em->getConnection()->rollBack();
        parent::tearDown();
    }

    public function testSharedBudgetAndConcurrency(): void
    {
        $db = $this->em->getConnection();
        $a = new OutboundBudget($db);
        $b = new OutboundBudget($db);
        $first = $a->acquire('discogs', 1);
        $second = $b->acquire('discogs', 2);

        try {
            $b->acquire('discogs', 3);
            self::fail('Concurrent request should have been rejected');
        } catch (TooManyRequestsHttpException $e) {
            self::assertSame(429, $e->getStatusCode());
        }
        $a->release('discogs', $first, 0);
        $b->release('discogs', $second, 0);
        for ($i = 2; $i < 40; ++$i) {
            $a->release('discogs', $b->acquire('discogs', 100 + $i), 0);
        }

        $this->expectException(TooManyRequestsHttpException::class);
        $b->acquire('discogs', 500);
    }

    public function testAccountQuotaDoesNotBlockAnotherAccount(): void
    {
        $budget = new OutboundBudget($this->em->getConnection());
        for ($i = 0; $i < 15; ++$i) {
            $budget->release('discogs', $budget->acquire('discogs', 27), 0);
        }
        $budget->release('discogs', $budget->acquire('discogs', 28), 0);
        $this->expectException(TooManyRequestsHttpException::class);
        $budget->acquire('discogs', 27);
    }

    public function testUpstreamCooldownIsSharedAndBlocksNetwork(): void
    {
        $http = new MockHttpClient(new MockResponse('', ['http_code' => 429, 'response_headers' => ['Retry-After: 45']]));
        $db = $this->em->getConnection();
        $logger = new NullLogger();
        $traffic = new MusicTraffic($db, $logger);
        for ($i = 0; $i < 2; ++$i) {
            $gateway = new MusicHttpClient($http, new OutboundBudget($db), $logger, $traffic);

            try {
                $gateway->request('GET', 'https://api.discogs.com/database/search', [], $i);
                self::fail('Expected cooldown');
            } catch (TooManyRequestsHttpException $e) {
                self::assertGreaterThan(0, (int) $e->getHeaders()['Retry-After']);
            }
        }
        self::assertSame(1, $http->getRequestsCount());
        $hours = $traffic->recent();
        self::assertSame(1, array_sum(array_column($hours, 'requests')));
        self::assertSame(1, array_sum(array_column($hours, 'upstreamThrottles')));
        self::assertSame(1, array_sum(array_column($hours, 'localThrottles')));
        self::assertGreaterThan(time() - 10, max(array_column($hours, 'lastUpstreamThrottleAt')));
    }

    public function testPreviewBudgetReservesPlaybackCapacity(): void
    {
        $budget = new OutboundBudget($this->em->getConnection());
        for ($i = 0; $i < 10; ++$i) {
            $budget->release('deezer', $budget->acquire('deezer', 1 + $i % 2), 0);
        }
        $budget->release('deezer', $budget->acquire('deezer', null), 0);
        $this->expectException(TooManyRequestsHttpException::class);
        $budget->acquire('deezer', 3);
    }

    public function testPublicProjectionOwnershipAndQueue(): void
    {
        $owner = (new User())->setEmail('queue@example.test')->setPassword('not-used');
        $other = (new User())->setEmail('other-queue@example.test')->setPassword('not-used');
        $record = (new Vinyl())->setTitle('Album')->setArtist('Band')->setUser($owner)->setDiscogsId(404)->setNotes('private')->setPaidPrice(12.5);
        for ($i = 1; $i <= 6; ++$i) {
            $record->addTrack((new Track())->setPosition((string) $i)->setTitle('Track '.$i));
        }
        $this->em->persist($owner);
        $this->em->persist($other);
        $this->em->persist($record);
        $this->em->flush();
        $repo = self::getContainer()->get(VinylRepository::class);
        self::assertSame([], $repo->discogsStatuses($other, [404]));
        self::assertTrue($repo->discogsStatuses($owner, [404])[404]['OWNED']);
        $view = (new PublicCollection())->present([$record], ['showRatings' => false, 'showStats' => false]);
        foreach (['notes', 'paidPrice', 'spaceId', 'positionInSpace', 'estimatedPrice', 'rating', 'barcode'] as $name) {
            self::assertArrayNotHasKey($name, $view['vinyls'][0]);
            self::assertArrayNotHasKey($name, $view['showcase']['recentAdditions'][0]);
        }
        $deezer = $this->createMock(DeezerService::class);
        $deezer->expects(self::exactly(6))->method('searchTrackPreview')->willReturn(['previewUrl' => null, 'trackId' => null]);
        $queue = new PreviewQueue($this->em->getConnection(), $deezer);
        self::assertSame(6, $queue->enqueue($owner->getId()));
        self::assertSame(0, $queue->enqueue($owner->getId()));
        self::assertSame(0, $queue->run($other->getId())['processed']);
        self::assertSame(5, $queue->run($owner->getId())['processed']);
        self::assertFalse($queue->run($owner->getId())['pending']);
        $db = $this->em->getConnection();
        self::assertSame(6, (int) $db->fetchOne("SELECT COUNT(*) FROM preview_job WHERE last_error = 'no_match' AND available_at > UNIX_TIMESTAMP()"));
        $queue->enqueue($owner->getId(), null, true);
        $unavailable = $this->createMock(DeezerService::class);
        $unavailable->method('searchTrackPreview')->willThrowException(new RuntimeException());
        $retry = new PreviewQueue($db, $unavailable);
        self::assertSame(0, $retry->run($owner->getId())['processed']);
        self::assertSame(1, (int) $db->fetchOne("SELECT COUNT(*) FROM preview_job WHERE last_error = 'upstream' AND attempts = 1 AND available_at > UNIX_TIMESTAMP()"));
    }
}
