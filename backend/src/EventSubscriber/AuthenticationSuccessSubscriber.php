<?php

declare(strict_types=1);

namespace App\EventSubscriber;

use App\Entity\RefreshToken;
use App\Entity\User;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationSuccessEvent;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;

class AuthenticationSuccessSubscriber implements EventSubscriberInterface
{
    private const REFRESH_TOKEN_TTL = '+30 days';

    public function __construct(
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    public static function getSubscribedEvents(): array
    {
        return [
            'lexik_jwt_authentication.on_authentication_success' => 'onAuthenticationSuccess',
        ];
    }

    public function onAuthenticationSuccess(AuthenticationSuccessEvent $event): void
    {
        $user = $event->getUser();
        if (!$user instanceof User || $user->isTwoFactorEnabled()) {
            return;
        }

        $refreshToken = new RefreshToken($user, new DateTimeImmutable(self::REFRESH_TOKEN_TTL));
        $this->entityManager->persist($refreshToken);
        $this->entityManager->flush();

        $data = $event->getData();
        $data['refresh_token'] = $refreshToken->getToken();
        $event->setData($data);
    }
}
