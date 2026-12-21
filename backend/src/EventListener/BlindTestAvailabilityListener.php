<?php

declare(strict_types=1);

namespace App\EventListener;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;

#[AsEventListener(event: KernelEvents::REQUEST, priority: 1)]
final readonly class BlindTestAvailabilityListener
{
    public function __construct(private bool $deezerAudioEnabled)
    {
    }

    public function __invoke(RequestEvent $event): void
    {
        if ($this->deezerAudioEnabled || !$event->isMainRequest()) {
            return;
        }

        $route = $event->getRequest()->attributes->getString('_route');
        if (!str_starts_with($route, 'api_blind_test_')) {
            return;
        }

        $event->setResponse(new JsonResponse([
            'error' => 'blind_test_unavailable',
            'message' => 'Le Blind Test est temporairement indisponible.',
        ], Response::HTTP_SERVICE_UNAVAILABLE));
    }
}
