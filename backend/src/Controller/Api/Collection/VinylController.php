<?php

declare(strict_types=1);

namespace App\Controller\Api\Collection;

use App\DTO\Request\CreateVinylRequest;
use App\DTO\Request\MoveVinylRequest;
use App\DTO\Request\UpdateVinylRequest;
use App\DTO\Response\PaginatedResponse;
use App\DTO\Response\VinylResponse;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use App\Repository\VinylRepository;
use App\Service\AuditService;
use App\Service\CollectionSpaceService;
use App\Service\DeezerService;
use App\Service\PreviewQueue;
use App\Service\SubscriptionService;
use App\Service\VinylService;
use InvalidArgumentException;
use RuntimeException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[Route('/api/vinyls')]
final class VinylController extends AbstractController
{
    public function __construct(
        private readonly VinylService $vinylService,
        private readonly VinylRepository $vinylRepository,
        private readonly CollectionSpaceService $spaceService,
        private readonly SubscriptionService $subscriptionService,
        private readonly AuditService $auditService,
        private readonly DeezerService $deezerService,
        private readonly PreviewQueue $previews,
    ) {
    }

    #[Route('', name: 'api_vinyls_list', methods: ['GET'])]
    public function list(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        $status = $request->query->get('status');
        $search = $request->query->get('search');
        $sortBy = $request->query->get('sort', 'addedDate');
        $sortOrder = $request->query->get('order', 'DESC');
        $page = max(1, $request->query->getInt('page', 1));
        $limit = max(1, min($request->query->getInt('limit', 20), 100));

        $statusEnum = null !== $status ? RecordStatus::tryFrom($status) : null;

        $paginator = $this->vinylRepository->findByUserWithFilters(
            $user,
            $statusEnum,
            $search,
            $sortBy,
            $sortOrder,
            $page,
            $limit,
        );

        $response = PaginatedResponse::create(
            $paginator,
            \count($paginator),
            $page,
            $limit,
            fn (Vinyl $vinyl) => $this->vinylResponse($vinyl),
        );

        return $this->json($response);
    }

    #[Route('/{id}', name: 'api_vinyls_show', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function show(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $vinyl = $this->vinylRepository->findOneByIdAndUser($id, $user);

        if (null === $vinyl) {
            return $this->json(['error' => 'not_found', 'message' => 'Vinyl not found'], Response::HTTP_NOT_FOUND);
        }

        return $this->json($this->vinylResponse($vinyl));
    }

    #[Route('', name: 'api_vinyls_create', methods: ['POST'])]
    public function create(
        #[MapRequestPayload] CreateVinylRequest $request,
        #[CurrentUser] User $user,
        Request $httpRequest,
    ): JsonResponse {
        // Bloquer les doublons (barcode et discogsId)
        $duplicateResult = ['inCollection' => false, 'inWishlist' => false, 'vinyl' => null];
        if (null !== $request->barcode && '' !== $request->barcode) {
            $duplicateResult = $this->vinylRepository->checkBarcodeForUser($request->barcode, $user);
        }
        if (null === $duplicateResult['vinyl'] && null !== $request->discogsId) {
            $duplicateResult = $this->vinylRepository->checkDiscogsIdForUser($request->discogsId, $user);
        }

        if (null !== $duplicateResult['vinyl']) {
            $targetStatus = $request->status;
            $isBlockedDuplicate = ($targetStatus === RecordStatus::OWNED->value && $duplicateResult['inCollection'])
                || ($targetStatus === RecordStatus::WISHLIST->value && $duplicateResult['inWishlist']);

            if ($isBlockedDuplicate) {
                return $this->json([
                    'error' => 'duplicate_vinyl',
                    'message' => $duplicateResult['inCollection']
                        ? 'Ce vinyle est déjà dans ta collection.'
                        : 'Ce vinyle est déjà dans ta liste de souhaits.',
                    'vinyl' => $this->vinylResponse($duplicateResult['vinyl']),
                ], Response::HTTP_CONFLICT);
            }
        }

        // Vérifier les limites de collection
        if ($request->status === RecordStatus::OWNED->value) {
            $currentCount = $this->vinylRepository->countByUserAndStatus($user, RecordStatus::OWNED);

            if (!$this->subscriptionService->canAddVinyl($user, $currentCount)) {
                $limit = $this->subscriptionService->getCollectionLimit($user);

                return $this->json([
                    'error' => 'collection_limit_reached',
                    'message' => "Limite de collection atteinte ({$limit} vinyles maximum). Passez au Pass Passionné pour plus de capacité.",
                    'currentCount' => $currentCount,
                    'limit' => $limit,
                ], Response::HTTP_FORBIDDEN);
            }
        }

        // Vérifier les limites de wishlist
        if ($request->status === RecordStatus::WISHLIST->value) {
            $currentCount = $this->vinylRepository->countByUserAndStatus($user, RecordStatus::WISHLIST);

            if (!$this->subscriptionService->canAddToWishlist($user, $currentCount)) {
                $limit = $this->subscriptionService->getWishlistLimit($user);

                return $this->json([
                    'error' => 'wishlist_limit_reached',
                    'message' => "Limite de liste de souhaits atteinte ({$limit} vinyles maximum). Passez au Pass Passionné pour plus de capacité.",
                    'currentCount' => $currentCount,
                    'limit' => $limit,
                ], Response::HTTP_FORBIDDEN);
            }
        }

        $skipDeezer = $httpRequest->query->getBoolean('skipDeezer', false);
        $vinyl = $this->vinylService->createVinyl($user, $request, $skipDeezer);

        // Log audit
        $this->auditService->log($user, 'vinyl.create', [
            'vinyl_id' => $vinyl->getId(),
            'title' => $vinyl->getTitle(),
            'artist' => $vinyl->getArtist(),
            'status' => $vinyl->getStatus()->value,
        ]);

        return $this->json($this->vinylResponse($vinyl), Response::HTTP_CREATED);
    }

    #[Route('/{id}', name: 'api_vinyls_update', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function update(
        int $id,
        #[MapRequestPayload] UpdateVinylRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $vinyl = $this->vinylRepository->findOneByIdAndUser($id, $user);

        if (null === $vinyl) {
            return $this->json(['error' => 'not_found', 'message' => 'Vinyl not found'], Response::HTTP_NOT_FOUND);
        }

        $vinyl = $this->vinylService->updateVinyl($vinyl, $request);

        return $this->json($this->vinylResponse($vinyl));
    }

    #[Route('/{id}', name: 'api_vinyls_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $vinyl = $this->vinylRepository->findOneByIdAndUser($id, $user);

        if (null === $vinyl) {
            return $this->json(['error' => 'not_found', 'message' => 'Vinyl not found'], Response::HTTP_NOT_FOUND);
        }

        // Capture info before deletion
        $vinylInfo = [
            'vinyl_id' => $vinyl->getId(),
            'title' => $vinyl->getTitle(),
            'artist' => $vinyl->getArtist(),
        ];

        $this->vinylService->deleteVinyl($vinyl);

        // Log audit
        $this->auditService->log($user, 'vinyl.delete', $vinylInfo);

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    #[Route('/{id}/status', name: 'api_vinyls_toggle_status', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function toggleStatus(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $vinyl = $this->vinylRepository->findOneByIdAndUser($id, $user);

        if (null === $vinyl) {
            return $this->json(['error' => 'not_found', 'message' => 'Vinyl not found'], Response::HTTP_NOT_FOUND);
        }

        // Le toggle passe de OWNED → WISHLIST ou WISHLIST → OWNED
        $currentStatus = $vinyl->getStatus();
        $targetStatus = RecordStatus::OWNED === $currentStatus ? RecordStatus::WISHLIST : RecordStatus::OWNED;

        // Vérifier les limites avant le toggle
        if (RecordStatus::OWNED === $targetStatus) {
            // On passe à OWNED, vérifier la limite de collection
            $currentCount = $this->vinylRepository->countByUserAndStatus($user, RecordStatus::OWNED);

            if (!$this->subscriptionService->canAddVinyl($user, $currentCount)) {
                $limit = $this->subscriptionService->getCollectionLimit($user);

                return $this->json([
                    'error' => 'collection_limit_reached',
                    'message' => "Limite de collection atteinte ({$limit} vinyles maximum). Passez au Pass Passionné pour plus de capacité.",
                    'currentCount' => $currentCount,
                    'limit' => $limit,
                ], Response::HTTP_FORBIDDEN);
            }
        } elseif (RecordStatus::WISHLIST === $targetStatus) {
            // On passe à WISHLIST, vérifier la limite de wishlist
            $currentCount = $this->vinylRepository->countByUserAndStatus($user, RecordStatus::WISHLIST);

            if (!$this->subscriptionService->canAddToWishlist($user, $currentCount)) {
                $limit = $this->subscriptionService->getWishlistLimit($user);

                return $this->json([
                    'error' => 'wishlist_limit_reached',
                    'message' => "Limite de liste de souhaits atteinte ({$limit} vinyles maximum). Passez au Pass Passionné pour plus de capacité.",
                    'currentCount' => $currentCount,
                    'limit' => $limit,
                ], Response::HTTP_FORBIDDEN);
            }
        }

        $vinyl = $this->vinylService->toggleStatus($vinyl);

        // Log audit
        $this->auditService->log($user, 'vinyl.status_change', [
            'vinyl_id' => $vinyl->getId(),
            'title' => $vinyl->getTitle(),
            'old_status' => $currentStatus->value,
            'new_status' => $vinyl->getStatus()->value,
        ]);

        return $this->json($this->vinylResponse($vinyl));
    }

    #[Route('/{id}/move', name: 'api_vinyls_move', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function move(
        int $id,
        #[MapRequestPayload] MoveVinylRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $vinyl = $this->vinylRepository->findOneByIdAndUser($id, $user);

        if (null === $vinyl) {
            return $this->json(['error' => 'not_found', 'message' => 'Vinyl not found'], Response::HTTP_NOT_FOUND);
        }

        try {
            $vinyl = $this->spaceService->moveVinyl($vinyl, $request, $user);

            return $this->json($this->vinylResponse($vinyl));
        } catch (InvalidArgumentException $e) {
            return $this->json(['error' => 'invalid_request', 'message' => $e->getMessage()], Response::HTTP_BAD_REQUEST);
        }
    }

    #[Route('/duplicates', name: 'api_vinyls_duplicates', methods: ['GET'])]
    public function duplicates(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        $ids = explode(',', $request->query->getString('ids'));
        if (\count($ids) > 20 || array_filter($ids, static fn (string $id): bool => !preg_match('/^[1-9][0-9]{0,8}$/D', $id))) {
            return $this->json(['error' => 'invalid_ids'], Response::HTTP_BAD_REQUEST);
        }

        return $this->json($this->vinylRepository->discogsStatuses($user, array_map('intval', $ids)));
    }

    #[Route('/check-duplicate', name: 'api_vinyls_check_duplicate', methods: ['GET'])]
    public function checkDuplicate(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        $barcode = $request->query->get('barcode');
        $discogsId = $request->query->get('discogsId');

        if (null === $barcode && null === $discogsId) {
            return $this->json([
                'error' => 'invalid_request',
                'message' => 'Barcode or discogsId is required',
            ], Response::HTTP_BAD_REQUEST);
        }

        $result = [
            'inCollection' => false,
            'inWishlist' => false,
            'vinyl' => null,
        ];

        // Check by barcode first (more specific)
        if (null !== $barcode && '' !== $barcode) {
            $result = $this->vinylRepository->checkBarcodeForUser($barcode, $user);
        }

        // If not found by barcode, check by discogsId
        if (null === $result['vinyl'] && null !== $discogsId) {
            $result = $this->vinylRepository->checkDiscogsIdForUser((int) $discogsId, $user);
        }

        return $this->json([
            'inCollection' => $result['inCollection'],
            'inWishlist' => $result['inWishlist'],
            'vinyl' => null !== $result['vinyl'] ? $this->vinylResponse($result['vinyl']) : null,
        ]);
    }

    #[Route('/{id}/enrich-deezer', name: 'api_vinyl_enrich_deezer_single', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function enrichDeezerSingle(
        int $id,
        #[CurrentUser] User $user,
    ): JsonResponse {
        if (null === $this->vinylRepository->findOneByIdAndUser($id, $user)) {
            return $this->json(['error' => 'not_found'], Response::HTTP_NOT_FOUND);
        }

        return $this->json(['queued' => $this->previews->enqueue((int) $user->getId(), $id)], Response::HTTP_ACCEPTED);
    }

    #[Route('/enrich-deezer', name: 'api_vinyls_enrich_deezer', methods: ['POST'])]
    public function enrichDeezer(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        $queued = $this->previews->enqueue((int) $user->getId(), null, $request->query->getBoolean('force'));

        return $this->json(['queued' => $queued], Response::HTTP_ACCEPTED);
    }

    #[Route('/previews/process', name: 'api_preview_batch', methods: ['POST'])]
    public function processPreviews(#[CurrentUser] User $user): JsonResponse
    {
        return $this->json($this->previews->run((int) $user->getId()));
    }

    #[Route('/deezer-preview/{trackId}', name: 'api_vinyls_deezer_preview', methods: ['GET'], requirements: ['trackId' => '\d+'])]
    public function deezerPreview(int $trackId, Request $request, #[CurrentUser] User $user): JsonResponse
    {
        $previewUrl = $this->deezerService->getTrackPreviewById($trackId, $user->getId(), $request->query->getBoolean('refresh'));

        if (null === $previewUrl) {
            return $this->json(['error' => 'not_found', 'message' => 'Preview not available'], Response::HTTP_NOT_FOUND);
        }

        return $this->json([
            'previewUrl' => $previewUrl,
            'expiresIn' => $this->previewExpiresIn($previewUrl),
        ], headers: ['Cache-Control' => 'private, no-store']);
    }

    #[Route('/deezer-search', name: 'api_vinyls_deezer_search', methods: ['GET'])]
    public function deezerSearch(Request $request): JsonResponse
    {
        $artist = $request->query->get('artist', '');
        $title = $request->query->get('title', '');

        if (empty($artist) && empty($title)) {
            return $this->json(['error' => 'bad_request', 'message' => 'artist or title required'], Response::HTTP_BAD_REQUEST);
        }

        $query = trim($artist.' '.$title);
        $results = $this->deezerService->searchAlbums($query);

        return $this->json(['results' => $results]);
    }

    #[Route('/deezer-track', name: 'api_vinyl_deezer_track', methods: ['GET'])]
    public function deezerTrack(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        $artist = trim($request->query->getString('artist'));
        $title = trim($request->query->getString('title'));
        if ('' === $artist || '' === $title || mb_strlen($artist) > 250 || mb_strlen($title) > 250) {
            return $this->json(['error' => 'invalid_track'], Response::HTTP_BAD_REQUEST);
        }

        try {
            $preview = $this->deezerService->searchTrackPreview($artist, $title, $user->getId(), $request->query->getBoolean('refresh'));
        } catch (TooManyRequestsHttpException $e) {
            throw $e;
        } catch (RuntimeException) {
            return $this->json(['error' => 'deezer_unavailable'], Response::HTTP_SERVICE_UNAVAILABLE);
        }

        $trackId = filter_var($preview['trackId'], \FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);

        return $this->json([
            'trackId' => false === $trackId ? null : $trackId,
            'previewUrl' => $preview['previewUrl'],
            'expiresIn' => $this->previewExpiresIn($preview['previewUrl']),
        ], headers: ['Cache-Control' => 'private, no-store']);
    }

    private function previewExpiresIn(?string $previewUrl): ?int
    {
        $expiresAt = DeezerService::previewExpiresAt($previewUrl);

        return null === $expiresAt ? null : max(0, $expiresAt - time());
    }

    private function vinylResponse(Vinyl $vinyl): VinylResponse
    {
        return VinylResponse::fromEntity($vinyl, includeDeezerTrackId: $this->deezerService->isAudioEnabled());
    }
}
