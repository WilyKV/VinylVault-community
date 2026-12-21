<?php

declare(strict_types=1);

namespace App\EventListener;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Security\Core\Authentication\Token\Storage\TokenStorageInterface;

/**
 * Global API rate limiter applied to ALL /api requests.
 * - Authenticated users: 300 req/min keyed by user ID
 * - Public endpoints: 30 req/min keyed by IP.
 *
 * Disabled in the test environment so functional tests are not throttled.
 */
#[AsEventListener(event: KernelEvents::REQUEST, priority: 6)]
final class ApiRateLimitListener
{
    public function __construct(
        private readonly RateLimiterFactory $apiLimiter,
        private readonly RateLimiterFactory $publicApiLimiter,
        private readonly TokenStorageInterface $tokenStorage,
        private readonly string $environment,
    ) {
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }

        // Disable global rate limiting in the test environment
        if ('test' === $this->environment) {
            return;
        }

        $request = $event->getRequest();
        $path = $request->getPathInfo();

        // Only apply to /api routes
        if (!str_starts_with($path, '/api')) {
            return;
        }

        // Skip health check
        if ('/api/health' === $path) {
            return;
        }

        // Determine key: user ID for authenticated, IP for anonymous
        $token = $this->tokenStorage->getToken();
        $user = $token?->getUser();

        if (null !== $user && \is_object($user) && method_exists($user, 'getId')) {
            // Authenticated user: 300 req/min by user ID
            $limiter = $this->apiLimiter->create('user_'.$user->getId());
        } else {
            // Anonymous: stricter limit by IP
            $limiter = $this->publicApiLimiter->create($request->getClientIp() ?? 'unknown');
        }

        $limit = $limiter->consume(1);

        if (!$limit->isAccepted()) {
            $retryAfter = $limit->getRetryAfter();
            $event->setResponse(
                new JsonResponse(
                    ['error' => 'Too many requests. Please slow down.'],
                    Response::HTTP_TOO_MANY_REQUESTS,
                    ['Retry-After' => $retryAfter->getTimestamp() - time()],
                ),
            );
        }
    }
}
