<?php

declare(strict_types=1);

namespace App\Controller;

use App\Enum\RecordStatus;
use App\Enum\ShareScope;
use App\Repository\VinylRepository;
use App\Service\PublicCollection;
use App\Service\ShareLinkService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

final class PublicShareController extends AbstractController
{
    public function __construct(
        private readonly ShareLinkService $shareLinkService,
        private readonly VinylRepository $vinylRepository,
        private readonly PublicCollection $publicCollection,
    ) {
    }

    #[Route('/api/share/{token}', name: 'public_share', methods: ['GET'])]
    public function show(string $token): JsonResponse
    {
        $shareLink = $this->shareLinkService->getValidShareLink($token);

        if (null === $shareLink) {
            return $this->json(
                [
                    'error' => 'invalid_or_expired',
                    'message' => 'This share link is invalid or has expired',
                ],
                Response::HTTP_NOT_FOUND,
            );
        }

        // Increment view count
        $this->shareLinkService->incrementViewCount($shareLink);

        $user = $shareLink->getUser();
        $scope = $shareLink->getScope();

        // Get vinyls based on scope
        $status = match ($scope) {
            ShareScope::COLLECTION => RecordStatus::OWNED,
            ShareScope::WISHLIST => RecordStatus::WISHLIST,
            ShareScope::ALL => null,
        };

        $vinyls = $this->vinylRepository->findAllByUserWithTracks($user, $status);

        return $this->json([
            'ownerName' => $user->getDisplayName() ?? 'Collector',
            'scope' => $scope->value,
        ] + $this->publicCollection->present($vinyls, $shareLink->getShowcaseConfig()), headers: ['Cache-Control' => 'private, no-store']);
    }
}
