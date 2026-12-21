<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\User;

final class UserResponse
{
    public function __construct(
        public readonly int $id,
        public readonly string $email,
        public readonly ?string $displayName,
        public readonly array $roles,
        public readonly bool $isAdmin,
        public readonly string $createdAt,
        public readonly string $subscriptionTier = 'free',
        public readonly ?string $subscriptionExpiresAt = null,
        public readonly ?int $customCollectionLimit = null,
        public readonly ?int $customWishlistLimit = null,
        public readonly ?int $customShareLinkLimit = null,
        public readonly ?string $customSubscriptionLabel = null,
    ) {
    }

    public static function fromEntity(User $user): self
    {
        return new self(
            id: $user->getId(),
            email: $user->getEmail(),
            displayName: $user->getDisplayName(),
            roles: $user->getRoles(),
            isAdmin: $user->isAdmin(),
            createdAt: $user->getCreatedAt()->format('c'),
            subscriptionTier: $user->getSubscriptionTierRaw(),
            subscriptionExpiresAt: $user->getSubscriptionExpiresAt()?->format('c'),
            customCollectionLimit: $user->getCustomCollectionLimit(),
            customWishlistLimit: $user->getCustomWishlistLimit(),
            customShareLinkLimit: $user->getCustomShareLinkLimit(),
            customSubscriptionLabel: $user->getCustomSubscriptionLabel(),
        );
    }
}
