<?php

declare(strict_types=1);

namespace App\EventListener;

use App\Entity\User;
use Lexik\Bundle\JWTAuthenticationBundle\Event\JWTAuthenticatedEvent;
use Lexik\Bundle\JWTAuthenticationBundle\Event\JWTCreatedEvent;
use Lexik\Bundle\JWTAuthenticationBundle\Events;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\Security\Core\Exception\BadCredentialsException;

final class SessionVersionListener
{
    #[AsEventListener(event: Events::JWT_CREATED)]
    public function onCreated(JWTCreatedEvent $event): void
    {
        $user = $event->getUser();
        if ($user instanceof User) {
            $payload = $event->getData();
            $payload['vv_auth_version'] = $user->getAuthVersion();
            $event->setData($payload);
        }
    }

    #[AsEventListener(event: Events::JWT_AUTHENTICATED)]
    public function onAuthenticated(JWTAuthenticatedEvent $event): void
    {
        $user = $event->getToken()->getUser();
        if ($user instanceof User && ($event->getPayload()['vv_auth_version'] ?? 0) !== $user->getAuthVersion()) {
            throw new BadCredentialsException('Session no longer valid.');
        }
    }
}
