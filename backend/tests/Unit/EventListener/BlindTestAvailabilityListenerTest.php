<?php

declare(strict_types=1);

namespace App\Tests\Unit\EventListener;

use App\EventListener\BlindTestAvailabilityListener;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\HttpKernelInterface;

final class BlindTestAvailabilityListenerTest extends TestCase
{
    public function testPausesExistingPublicGamesAndNewGames(): void
    {
        $listener = new BlindTestAvailabilityListener(false);

        foreach (['api_blind_test_public', 'api_blind_test_create'] as $route) {
            $event = $this->requestEvent($route);
            $listener($event);

            self::assertSame(Response::HTTP_SERVICE_UNAVAILABLE, $event->getResponse()?->getStatusCode());
        }
    }

    public function testLeavesVinylSearchAndEnabledGamesAvailable(): void
    {
        $search = $this->requestEvent('api_discogs_proxy_search');
        (new BlindTestAvailabilityListener(false))($search);
        self::assertNull($search->getResponse());

        $game = $this->requestEvent('api_blind_test_public');
        (new BlindTestAvailabilityListener(true))($game);
        self::assertNull($game->getResponse());
    }

    private function requestEvent(string $route): RequestEvent
    {
        $request = new Request(attributes: ['_route' => $route]);

        return new RequestEvent($this->createMock(HttpKernelInterface::class), $request, HttpKernelInterface::MAIN_REQUEST);
    }
}
