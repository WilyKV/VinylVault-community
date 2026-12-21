<?php

declare(strict_types=1);

namespace App\Controller\Api\Collection;

use App\DTO\Response\CommunityVinylResponse;
use App\Service\CommunityVinylService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/community-vinyls')]
final class CommunityVinylController extends AbstractController
{
    public function __construct(
        private readonly CommunityVinylService $communityVinylService,
    ) {
    }

    #[Route('/barcode/{barcode}', name: 'api_community_vinyls_by_barcode', methods: ['GET'])]
    public function findByBarcode(string $barcode): JsonResponse
    {
        $vinyl = $this->communityVinylService->findByBarcode($barcode);

        if (null === $vinyl) {
            return $this->json(
                ['error' => 'not_found', 'message' => 'No community vinyl found for this barcode'],
                Response::HTTP_NOT_FOUND,
            );
        }

        return $this->json(CommunityVinylResponse::fromEntity($vinyl));
    }
}
