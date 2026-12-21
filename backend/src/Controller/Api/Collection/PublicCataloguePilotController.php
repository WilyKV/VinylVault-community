<?php

declare(strict_types=1);

namespace App\Controller\Api\Collection;

use App\Service\CataloguePilot;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

final readonly class PublicCataloguePilotController
{
    #[Route('/api/catalogue/pilot', name: 'api_catalogue_public_pilot', methods: ['GET'])]
    public function __invoke(CataloguePilot $pilot): JsonResponse
    {
        return new JsonResponse(['open' => $pilot->isEnabled()], headers: ['Cache-Control' => 'no-store']);
    }
}
