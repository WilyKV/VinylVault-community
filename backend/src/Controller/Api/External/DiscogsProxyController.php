<?php

declare(strict_types=1);

namespace App\Controller\Api\External;

use App\Entity\User;
use App\Service\DiscogsProxyService;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;
use Throwable;

#[Route('/api/discogs-proxy')]
#[IsGranted('ROLE_USER')]
final class DiscogsProxyController extends AbstractController
{
    public function __construct(
        private readonly DiscogsProxyService $discogsProxyService,
        private readonly LoggerInterface $logger,
    ) {
    }

    #[Route('/search', name: 'api_discogs_proxy_search', methods: ['GET'])]
    public function search(Request $request, #[CurrentUser] ?User $user): JsonResponse
    {
        if (!$user || !$user->isConnectedToDiscogs()) {
            return $this->notConnectedResponse();
        }

        $params = [
            'type' => $request->query->get('type', 'release'),
            'per_page' => (int) $request->query->get('per_page', 10),
            'page' => (int) $request->query->get('page', 1),
        ];

        // Ajouter q seulement s'il est fourni
        if ($query = $request->query->get('q')) {
            $params['q'] = $query;
        }

        // Ajouter les filtres optionnels
        foreach (['format', 'country', 'year', 'style', 'artist', 'barcode', 'sort', 'sort_order'] as $filter) {
            if ($value = $request->query->get($filter)) {
                $params[$filter] = $value;
            }
        }

        if ($params['per_page'] < 1 || $params['per_page'] > 50 || $params['page'] < 1 || $params['page'] > 100
            || !\in_array($params['type'], ['release', 'master', 'artist', 'label'], true)
            || \strlen(http_build_query($params)) > 1500) {
            return $this->json(['error' => 'invalid_search'], Response::HTTP_BAD_REQUEST);
        }

        try {
            return new JsonResponse($this->discogsProxyService->search($user, $params));
        } catch (TooManyRequestsHttpException $e) {
            throw $e;
        } catch (Throwable $e) {
            return $this->unavailableResponse($e);
        }
    }

    #[Route('/releases/{id}', name: 'api_discogs_proxy_release', methods: ['GET'])]
    public function getRelease(int $id, #[CurrentUser] ?User $user): JsonResponse
    {
        if (!$user || !$user->isConnectedToDiscogs()) {
            return $this->notConnectedResponse();
        }

        try {
            return new JsonResponse($this->discogsProxyService->getRelease($user, $id));
        } catch (TooManyRequestsHttpException $e) {
            throw $e;
        } catch (Throwable $e) {
            return $this->unavailableResponse($e);
        }
    }

    #[Route('/marketplace/stats/{id}', name: 'api_discogs_proxy_marketplace', methods: ['GET'])]
    public function getMarketplaceStats(int $id, #[CurrentUser] ?User $user): JsonResponse
    {
        if (!$user || !$user->isConnectedToDiscogs()) {
            return $this->notConnectedResponse();
        }

        try {
            return new JsonResponse($this->discogsProxyService->getMarketplaceStats($user, $id));
        } catch (TooManyRequestsHttpException $e) {
            throw $e;
        } catch (Throwable $e) {
            return $this->unavailableResponse($e);
        }
    }

    private function notConnectedResponse(): JsonResponse
    {
        return new JsonResponse([
            'error' => 'not_connected_to_discogs',
            'message' => 'You must connect your Discogs account first',
        ], Response::HTTP_FORBIDDEN);
    }

    private function unavailableResponse(Throwable $e): JsonResponse
    {
        $this->logger->error('Discogs proxy error', ['type' => $e::class]);

        return new JsonResponse([
            'error' => 'discogs_unavailable',
            'message' => 'Discogs API is currently unavailable. Please try again.',
        ], Response::HTTP_BAD_GATEWAY);
    }
}
