<?php

declare(strict_types=1);

namespace App\EventListener;

use App\Entity\User;
use App\Service\AuditService;
use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationSuccessEvent;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;

#[AsEventListener(event: 'lexik_jwt_authentication.on_authentication_success')]
final class LoginListener
{
    public function __construct(
        private readonly AuditService $auditService,
    ) {
    }

    public function __invoke(AuthenticationSuccessEvent $event): void
    {
        $user = $event->getUser();

        if (!$user instanceof User) {
            return;
        }

        // Log successful login
        $this->auditService->log($user, 'user.login', [
            'email' => $user->getEmail(),
        ]);
    }
}
