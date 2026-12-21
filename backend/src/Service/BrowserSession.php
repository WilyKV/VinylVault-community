<?php

declare(strict_types=1);

namespace App\Service;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Event\ResponseEvent;

final class BrowserSession
{
    private const NAME = '__Host-vv-refresh';

    private static function acceptsCookie(Request $request): bool
    {
        return 'VinylVault' === $request->headers->get('X-Requested-With')
            && 'same-origin' === $request->headers->get('Sec-Fetch-Site')
            && $request->isMethod('POST');
    }

    public static function read(Request $request, mixed $value): string
    {
        if ('cookie' === $value && self::acceptsCookie($request)) {
            return $request->cookies->getString(self::NAME);
        }

        return \is_string($value) ? $value : '';
    }

    #[AsEventListener]
    public function onResponse(ResponseEvent $event): void
    {
        $request = $event->getRequest();
        $response = $event->getResponse();
        if (!$event->isMainRequest() || !$response instanceof JsonResponse || !str_starts_with($request->getPathInfo(), '/api/')) {
            return;
        }
        $response->headers->set('Cache-Control', 'private, no-store');
        if (!$response->isSuccessful() || !self::acceptsCookie($request) || !str_starts_with($request->getPathInfo(), '/api/auth/')) {
            return;
        }
        if ('/api/auth/logout' === $request->getPathInfo()) {
            $response->headers->clearCookie(self::NAME, '/', null, true, true, Cookie::SAMESITE_STRICT);

            return;
        }

        $data = json_decode((string) $response->getContent(), true);
        if (!isset($data['refresh_token'], $data['token'])) {
            return;
        }

        $response->headers->setCookie(Cookie::create(self::NAME, $data['refresh_token'], time() + 2592000, '/', null, true, true, false, Cookie::SAMESITE_STRICT));
        $data['refresh_token'] = 'cookie';
        $response->setData($data);
    }
}
