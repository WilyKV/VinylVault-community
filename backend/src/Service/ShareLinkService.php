<?php

declare(strict_types=1);

namespace App\Service;

use App\DTO\Request\CreateShareLinkRequest;
use App\Entity\ShareLink;
use App\Entity\User;
use App\Enum\ShareLinkType;
use App\Enum\ShareScope;
use App\Repository\ShareLinkRepository;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;

final class ShareLinkService
{
    public function __construct(
        private readonly ShareLinkRepository $shareLinkRepository,
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    public function createShareLink(User $user, CreateShareLinkRequest $request): ShareLink
    {
        $shareLink = new ShareLink();
        $shareLink->setUser($user);
        $shareLink->setType(ShareLinkType::from($request->type));
        $shareLink->setScope(ShareScope::from($request->scope));

        // Set expiration for temporary links
        if ('TEMPORARY' === $request->type && null !== $request->expiresIn) {
            $expiresAt = new DateTimeImmutable(\sprintf('+%d seconds', $request->expiresIn));
            $shareLink->setExpiresAt($expiresAt);
        } elseif ('TEMPORARY' === $request->type && null === $request->expiresIn) {
            // Default to 7 days for temporary links without explicit expiration
            $shareLink->setExpiresAt(new DateTimeImmutable('+7 days'));
        }

        $this->shareLinkRepository->save($shareLink, flush: true);

        return $shareLink;
    }

    public function revokeShareLink(ShareLink $shareLink): void
    {
        $shareLink->deactivate();
        $this->entityManager->flush();
    }

    public function deleteShareLink(ShareLink $shareLink): void
    {
        $this->shareLinkRepository->remove($shareLink, flush: true);
    }

    public function updateShowcaseConfig(ShareLink $shareLink, ?array $showcaseConfig): void
    {
        $shareLink->setShowcaseConfig($showcaseConfig);
        $this->entityManager->flush();
    }

    public function incrementViewCount(ShareLink $shareLink): void
    {
        $shareLink->incrementViewCount();
        $this->entityManager->flush();
    }

    public function getValidShareLink(string $token): ?ShareLink
    {
        return $this->shareLinkRepository->findValidByToken($token);
    }

    /**
     * Clean up expired temporary links.
     */
    public function cleanupExpiredLinks(): int
    {
        return $this->shareLinkRepository->deleteExpiredLinks();
    }
}
