<?php

declare(strict_types=1);

namespace App\Controller\Api\Social;

use App\DTO\Request\CreateShareLinkRequest;
use App\DTO\Response\ShareLinkResponse;
use App\Entity\User;
use App\Repository\ShareLinkRepository;
use App\Service\ShareLinkService;
use App\Service\SubscriptionService;
use JsonException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[Route('/api/share-links')]
final class ShareLinkController extends AbstractController
{
    public function __construct(
        private readonly ShareLinkService $shareLinkService,
        private readonly ShareLinkRepository $shareLinkRepository,
        private readonly SubscriptionService $subscriptionService,
    ) {
    }

    #[Route('', name: 'api_share_links_list', methods: ['GET'])]
    public function list(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $baseUrl = $request->getSchemeAndHttpHost();
        $shareLinks = $this->shareLinkRepository->findByUser($user);

        $response = array_map(
            static fn ($shareLink) => ShareLinkResponse::fromEntity($shareLink, $baseUrl),
            $shareLinks,
        );

        return $this->json($response);
    }

    #[Route('', name: 'api_share_links_create', methods: ['POST'])]
    public function create(
        #[MapRequestPayload] CreateShareLinkRequest $request,
        #[CurrentUser] User $user,
        Request $httpRequest,
    ): JsonResponse {
        // Vérifier les limites de partage
        $currentCount = $this->shareLinkRepository->countByUser($user);

        if (!$this->subscriptionService->canCreateShareLink($user, $currentCount)) {
            $limit = $this->subscriptionService->getShareLinkLimit($user);

            if (0 === $limit) {
                return $this->json([
                    'error' => 'subscription_required',
                    'message' => 'Vous devez avoir un abonnement Pass Mélomane ou Pass Passionné pour partager votre collection',
                    'requiredTier' => 'standard',
                ], Response::HTTP_FORBIDDEN);
            }

            return $this->json([
                'error' => 'share_limit_reached',
                'message' => "Limite de partage atteinte ({$limit} lien maximum). Passez au Pass Passionné pour des partages illimités.",
                'currentCount' => $currentCount,
                'limit' => $limit,
            ], Response::HTTP_FORBIDDEN);
        }

        $shareLink = $this->shareLinkService->createShareLink($user, $request);
        $baseUrl = $httpRequest->getSchemeAndHttpHost();

        return $this->json(
            ShareLinkResponse::fromEntity($shareLink, $baseUrl),
            Response::HTTP_CREATED,
        );
    }

    #[Route('/{id}', name: 'api_share_links_show', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function show(int $id, #[CurrentUser] User $user, Request $request): JsonResponse
    {
        $shareLink = $this->shareLinkRepository->findOneByIdAndUser($id, $user);

        if (null === $shareLink) {
            return $this->json(
                ['error' => 'not_found', 'message' => 'Share link not found'],
                Response::HTTP_NOT_FOUND,
            );
        }

        $baseUrl = $request->getSchemeAndHttpHost();

        return $this->json(ShareLinkResponse::fromEntity($shareLink, $baseUrl));
    }

    #[Route('/{id}', name: 'api_share_links_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $shareLink = $this->shareLinkRepository->findOneByIdAndUser($id, $user);

        if (null === $shareLink) {
            return $this->json(
                ['error' => 'not_found', 'message' => 'Share link not found'],
                Response::HTTP_NOT_FOUND,
            );
        }

        $this->shareLinkService->deleteShareLink($shareLink);

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    #[Route('/{id}/revoke', name: 'api_share_links_revoke', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function revoke(int $id, #[CurrentUser] User $user, Request $request): JsonResponse
    {
        $shareLink = $this->shareLinkRepository->findOneByIdAndUser($id, $user);

        if (null === $shareLink) {
            return $this->json(
                ['error' => 'not_found', 'message' => 'Share link not found'],
                Response::HTTP_NOT_FOUND,
            );
        }

        $this->shareLinkService->revokeShareLink($shareLink);
        $baseUrl = $request->getSchemeAndHttpHost();

        return $this->json(ShareLinkResponse::fromEntity($shareLink, $baseUrl));
    }

    #[Route('/{id}/showcase', name: 'api_share_links_showcase', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function updateShowcase(int $id, #[CurrentUser] User $user, Request $request): JsonResponse
    {
        $shareLink = $this->shareLinkRepository->findOneByIdAndUser($id, $user);

        if (null === $shareLink) {
            return $this->json(
                ['error' => 'not_found', 'message' => 'Share link not found'],
                Response::HTTP_NOT_FOUND,
            );
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $showcaseConfig = $data['showcaseConfig'] ?? null;

        $this->shareLinkService->updateShowcaseConfig($shareLink, $showcaseConfig);
        $baseUrl = $request->getSchemeAndHttpHost();

        return $this->json(ShareLinkResponse::fromEntity($shareLink, $baseUrl));
    }
}
