<?php

declare(strict_types=1);

namespace App\EventListener;

use App\Service\InstanceAccess;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;

#[AsEventListener(event: KernelEvents::REQUEST, priority: 10)]
final readonly class InstanceAccessListener
{
    public function __construct(private InstanceAccess $access, private Security $security)
    {
    }

    public function __invoke(RequestEvent $event): void
    {
        if (!$event->isMainRequest() || !$this->access->isRestricted()) {
            return;
        }

        $route = $event->getRequest()->attributes->getString('_route');
        if (\in_array($route, ['api_auth_register', 'google_oauth_initiate_login'], true)) {
            $event->setResponse(new JsonResponse([
                'error' => 'invite_only',
                'message' => 'Cette instance est réservée aux personnes invitées.',
            ], 403));

            return;
        }

        if (str_starts_with($route, 'api_catalogue_') || str_starts_with($route, 'api_admin_catalogue_')
            || str_starts_with($route, 'api_community_vinyls_') || str_starts_with($route, 'stripe_')
            || str_starts_with($route, 'api_admin_plans_') || str_starts_with($route, 'api_subscription_trial_')
            || \in_array($route, [
                'api_plans_public', 'api_subscription_change', 'api_subscription_cancel', 'api_subscription_invoices',
                'api_subscription_billing_portal', 'api_admin_users_update_subscription',
                'api_admin_users_update_custom_limits', 'api_admin_transactions',
            ], true)) {
            $event->setResponse(new JsonResponse(['error' => 'feature_unavailable'], 404));
        }
    }

    #[AsEventListener(event: KernelEvents::REQUEST, priority: 1)]
    public function requireLoginForShares(RequestEvent $event): void
    {
        if (!$event->isMainRequest() || !$this->access->isRestricted()) {
            return;
        }

        $route = $event->getRequest()->attributes->getString('_route');
        if (('public_share' === $route || str_starts_with($route, 'api_vote_poll_public_')
            || str_starts_with($route, 'api_blind_test_public')) && null === $this->security->getUser()) {
            $event->setResponse(new JsonResponse(['error' => 'invite_only'], 401));
        }
    }
}
