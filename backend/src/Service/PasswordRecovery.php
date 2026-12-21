<?php

declare(strict_types=1);

namespace App\Service;

use App\Repository\RefreshTokenRepository;
use App\Repository\UserRepository;
use DateTimeImmutable;
use Doctrine\DBAL\LockMode;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\TerminateEvent;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Throwable;

final readonly class PasswordRecovery
{
    public const REQUEST_EMAIL = '_vinylvault_password_recovery_email';

    public function __construct(
        private UserRepository $users,
        private RefreshTokenRepository $refreshTokens,
        private EntityManagerInterface $entityManager,
        private UserPasswordHasherInterface $passwordHasher,
        private MailerService $mailer,
        private LoggerInterface $logger,
    ) {
    }

    #[AsEventListener]
    public function sendAfterResponse(TerminateEvent $event): void
    {
        $email = $event->getRequest()->attributes->get(self::REQUEST_EMAIL);
        if (!\is_string($email)) {
            return;
        }

        try {
            $user = $this->users->findOneBy(['email' => $email]);
            if (null === $user || !$user->isEmailVerified()) {
                return;
            }

            $token = bin2hex(random_bytes(32));
            $user->requestPasswordReset(hash('sha256', $token), new DateTimeImmutable('+30 minutes'));
            $this->entityManager->flush();
            $this->mailer->sendPasswordReset($user, $token);
        } catch (Throwable $exception) {
            $this->logger->error('Password recovery delivery failed', ['exception_type' => $exception::class]);
        }
    }

    public function reset(string $token, string $password): bool
    {
        $hash = hash('sha256', $token);
        $user = $this->users->findOneBy(['passwordResetHash' => $hash]);
        if (null === $user) {
            return false;
        }

        return $this->entityManager->wrapInTransaction(function (EntityManagerInterface $em) use ($user, $hash, $password): bool {
            $em->refresh($user, LockMode::PESSIMISTIC_WRITE);
            if (!$user->isEmailVerified() || !$user->acceptsPasswordReset($hash, new DateTimeImmutable())) {
                return false;
            }

            $user->setPassword($this->passwordHasher->hashPassword($user, $password));
            $user->revokeSessions();
            $this->refreshTokens->deleteAllForUser($user);

            return true;
        });
    }
}
