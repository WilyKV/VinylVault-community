<?php

declare(strict_types=1);

namespace App\EventListener;

use App\Service\CataloguePilot;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;

#[AsEventListener(event: KernelEvents::REQUEST, priority: 1)]
final readonly class CatalogueBetaListener
{
    public function __construct(private CataloguePilot $pilot)
    {
    }

    public function __invoke(RequestEvent $event): void
    {
        if (!$this->pilot->usesIndependentCatalogue() || !$event->isMainRequest()) {
            return;
        }

        $route = $event->getRequest()->attributes->getString('_route');
        if (($this->pilot->isPrivate() && (str_starts_with($route, 'stripe_') || str_contains($route, 'deezer')
            || \in_array($route, ['api_subscription_change', 'api_subscription_cancel', 'api_subscription_invoices', 'api_subscription_billing_portal'], true)))
            || str_starts_with($route, 'api_discogs_proxy_')
            || \in_array($route, ['discogs_oauth_initiate', 'discogs_oauth_initiate_login', 'discogs_oauth_callback', 'api_community_vinyls_by_barcode', 'api_recommendations_list'], true)) {
            $event->setResponse(new JsonResponse([
                'error' => 'catalogue_beta_independent',
                'message' => 'Cette version de test utilise le catalogue VinylVault.',
            ], Response::HTTP_NOT_FOUND));
        }
    }
}
