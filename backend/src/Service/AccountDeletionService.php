<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\User;
use App\Enum\SubscriptionTier;
use App\Repository\UserRepository;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;

class AccountDeletionService
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly UserRepository $userRepository,
        private readonly AuditService $auditService,
        private readonly ?InstanceAccess $instanceAccess = null,
    ) {
    }

    public function requestDeletion(User $user): void
    {
        $user->setDeletionRequestedAt(new DateTimeImmutable());

        $hasPremiumActive = !($this->instanceAccess?->isRestricted() ?? false)
            && SubscriptionTier::PREMIUM === $user->getSubscriptionTier()
            && null !== $user->getSubscriptionExpiresAt()
            && $user->getSubscriptionExpiresAt() > new DateTimeImmutable();

        $user->anonymize();

        if ($hasPremiumActive) {
            $user->setScheduledDeletionDate($user->getSubscriptionExpiresAt());
            $this->entityManager->flush();
        } else {
            $this->entityManager->remove($user);
            $this->entityManager->flush();
        }
    }

    public function processScheduledDeletions(): int
    {
        $today = new DateTimeImmutable('today');
        $users = $this->userRepository->createQueryBuilder('u')
            ->where('u.scheduledDeletionDate <= :today')
            ->andWhere('u.anonymizedAt IS NOT NULL')
            ->setParameter('today', $today)
            ->getQuery()
            ->getResult();

        $count = 0;
        foreach ($users as $user) {
            $this->entityManager->remove($user);
            ++$count;
        }

        if ($count > 0) {
            $this->entityManager->flush();
        }

        return $count;
    }
}
