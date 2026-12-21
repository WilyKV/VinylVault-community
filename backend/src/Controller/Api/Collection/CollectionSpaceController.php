<?php

declare(strict_types=1);

namespace App\Controller\Api\Collection;

use App\DTO\Request\CreateSpaceRequest;
use App\DTO\Request\UpdateSpaceRequest;
use App\DTO\Response\SpaceResponse;
use App\DTO\Response\VinylResponse;
use App\Entity\User;
use App\Repository\CollectionSpaceRepository;
use App\Repository\VinylRepository;
use App\Service\CollectionSpaceService;
use App\Service\DeezerService;
use JsonException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[Route('/api/spaces')]
final class CollectionSpaceController extends AbstractController
{
    public function __construct(
        private readonly CollectionSpaceService $spaceService,
        private readonly CollectionSpaceRepository $spaceRepository,
        private readonly VinylRepository $vinylRepository,
    ) {
    }

    #[Route('', name: 'api_spaces_list', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        $spaces = $this->spaceRepository->findAllByUser($user);

        return $this->json(array_map(
            static fn ($space) => SpaceResponse::fromEntity($space),
            $spaces,
        ));
    }

    #[Route('/{id}', name: 'api_spaces_show', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function show(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $space = $this->spaceRepository->findOneByIdAndUser($id, $user);

        if (null === $space) {
            return $this->json(['error' => 'not_found', 'message' => 'Space not found'], Response::HTTP_NOT_FOUND);
        }

        return $this->json(SpaceResponse::fromEntity($space));
    }

    #[Route('', name: 'api_spaces_create', methods: ['POST'])]
    public function create(
        #[MapRequestPayload] CreateSpaceRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $space = $this->spaceService->createSpace($user, $request);

        return $this->json(SpaceResponse::fromEntity($space), Response::HTTP_CREATED);
    }

    #[Route('/{id}', name: 'api_spaces_update', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function update(
        int $id,
        #[MapRequestPayload] UpdateSpaceRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $space = $this->spaceRepository->findOneByIdAndUser($id, $user);

        if (null === $space) {
            return $this->json(['error' => 'not_found', 'message' => 'Space not found'], Response::HTTP_NOT_FOUND);
        }

        $space = $this->spaceService->updateSpace($space, $request);

        return $this->json(SpaceResponse::fromEntity($space));
    }

    #[Route('/{id}', name: 'api_spaces_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $space = $this->spaceRepository->findOneByIdAndUser($id, $user);

        if (null === $space) {
            return $this->json(['error' => 'not_found', 'message' => 'Space not found'], Response::HTTP_NOT_FOUND);
        }

        $this->spaceService->deleteSpace($space);

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    #[Route('/reorder', name: 'api_spaces_reorder', methods: ['POST'])]
    public function reorder(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $spaceIds = $data['spaceIds'] ?? [];

        if (!\is_array($spaceIds)) {
            return $this->json(['error' => 'invalid_request', 'message' => 'spaceIds must be an array'], Response::HTTP_BAD_REQUEST);
        }

        $this->spaceService->reorderSpaces($user, $spaceIds);

        $spaces = $this->spaceRepository->findAllByUser($user);

        return $this->json(array_map(
            static fn ($space) => SpaceResponse::fromEntity($space),
            $spaces,
        ));
    }

    #[Route('/{id}/vinyls', name: 'api_spaces_vinyls', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function getVinyls(int $id, #[CurrentUser] User $user, DeezerService $deezerService): JsonResponse
    {
        $space = $this->spaceRepository->findOneByIdAndUser($id, $user);

        if (null === $space) {
            return $this->json(['error' => 'not_found', 'message' => 'Space not found'], Response::HTTP_NOT_FOUND);
        }

        $vinyls = $space->getVinyls()->toArray();
        usort($vinyls, static fn ($a, $b) => ($a->getPositionInSpace() ?? 0) - ($b->getPositionInSpace() ?? 0));

        $includeDeezerTrackId = $deezerService->isAudioEnabled();

        return $this->json(array_map(
            static fn ($vinyl) => VinylResponse::fromEntity($vinyl, includeDeezerTrackId: $includeDeezerTrackId),
            $vinyls,
        ));
    }
}
