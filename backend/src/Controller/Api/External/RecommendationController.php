<?php

declare(strict_types=1);

namespace App\Controller\Api\External;

use App\Entity\User;
use App\Service\RecommendationService;
use App\Service\SubscriptionService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Contracts\Cache\CacheInterface;

#[Route('/api/recommendations')]
final class RecommendationController extends AbstractController
{
    public function __construct(
        private readonly RecommendationService $recommendationService,
        private readonly SubscriptionService $subscriptionService,
        private readonly CacheInterface $cache,
    ) {
    }

    #[Route('', name: 'api_recommendations_list', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'recommendations')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        $recommendations = $this->recommendationService->getRecommendations($user);

        return $this->json($recommendations);
    }

    #[Route('/dismiss/{discogsId}', name: 'api_recommendations_dismiss', methods: ['POST'], requirements: ['discogsId' => '\d+'])]
    public function dismiss(int $discogsId, #[CurrentUser] User $user): JsonResponse
    {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'recommendations')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        // Store dismissed IDs in cache
        $cacheKey = 'dismissed_recommendations_user_'.$user->getId();
        $dismissed = $this->cache->get($cacheKey, static fn () => []);

        if (!\in_array($discogsId, $dismissed, true)) {
            $dismissed[] = $discogsId;
            $this->cache->delete($cacheKey);
            $this->cache->get($cacheKey, static function ($item) use ($dismissed) {
                $item->expiresAfter(86400 * 30); // 30 days

                return $dismissed;
            });
        }

        // Invalidate recommendations cache to regenerate without dismissed item
        $recoCacheKey = 'recommendations_user_'.$user->getId();
        $this->cache->delete($recoCacheKey);

        return $this->json(['success' => true]);
    }
}
