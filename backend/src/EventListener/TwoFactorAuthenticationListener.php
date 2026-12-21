<?php

declare(strict_types=1);

namespace App\EventListener;

use App\Entity\User;
use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationSuccessEvent;
use Psr\Cache\CacheItemPoolInterface;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;

#[AsEventListener(event: 'lexik_jwt_authentication.on_authentication_success')]
final class TwoFactorAuthenticationListener
{
    public function __construct(
        private readonly CacheItemPoolInterface $cache,
    ) {
    }

    public function __invoke(AuthenticationSuccessEvent $event): void
    {
        $user = $event->getUser();

        if (!$user instanceof User) {
            return;
        }

        if (!$user->isTwoFactorEnabled()) {
            return;
        }

        // A pending challenge is never a bearer credential.
        $tempToken = bin2hex(random_bytes(32));
        $item = $this->cache->getItem('pending_2fa_'.hash('sha256', $tempToken));
        $item->set(['user_id' => $user->getId(), 'auth_version' => $user->getAuthVersion()]);
        $item->expiresAfter(300);
        $this->cache->save($item);

        // Replace the response data
        $event->setData([
            'twoFactorRequired' => true,
            'tempToken' => $tempToken,
        ]);
    }
}
