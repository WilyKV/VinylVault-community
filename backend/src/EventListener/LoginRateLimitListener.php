<?php

declare(strict_types=1);

namespace App\EventListener;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\RateLimiter\RateLimiterFactory;

/**
 * Apply rate limiting to login endpoint.
 */
#[AsEventListener(event: KernelEvents::REQUEST, priority: 10)]
final class LoginRateLimitListener
{
    public function __construct(
        private readonly RateLimiterFactory $loginLimiter,
        private readonly string $corsAllowOrigin = '^https?://(localhost|127\.0\.0\.1)(:[0-9]+)?$',
    ) {
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        $request = $event->getRequest();

        // Only apply to POST login endpoint (OPTIONS preflight must not be blocked)
        if ('/api/auth/login' !== $request->getPathInfo() || 'POST' !== $request->getMethod()) {
            return;
        }

        $limiter = $this->loginLimiter->create($request->getClientIp());

        if (false === $limiter->consume(1)->isAccepted()) {
            $response = new JsonResponse(
                [
                    'error' => 'rate_limit',
                    'message' => 'Trop de tentatives de connexion. Veuillez réessayer dans quelques minutes.',
                ],
                Response::HTTP_TOO_MANY_REQUESTS,
            );

            $this->attachCorsHeaders($response, $request->headers->get('Origin'));

            $event->setResponse($response);
        }
    }

    private function attachCorsHeaders(JsonResponse $response, ?string $origin): void
    {
        if (null === $origin || '' === $origin) {
            return;
        }

        $corsAllowOrigin = trim($this->corsAllowOrigin, "'\"");
        if ('' !== $corsAllowOrigin && !preg_match('{'.$corsAllowOrigin.'}', $origin)) {
            return;
        }

        $response->headers->set('Access-Control-Allow-Origin', $origin);
        $response->headers->set('Vary', 'Origin');
    }
}
