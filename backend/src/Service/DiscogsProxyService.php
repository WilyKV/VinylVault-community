<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\User;
use Symfony\Contracts\Cache\CacheInterface;
use Symfony\Contracts\Cache\ItemInterface;

// Only cache public catalog data. MusicHttpClient meters actual outgoing requests.
final class DiscogsProxyService
{
    private const TTL_SEARCH = 3600;

    private const TTL_RELEASE = 14400;

    private const TTL_MARKETPLACE_STATS = 3600;

    public function __construct(
        private readonly DiscogsOAuthService $discogsOAuthService,
        private readonly CacheInterface $cache,
    ) {
    }

    /**
     * @param array<string, int|string> $params
     *
     * @return array<mixed>
     */
    public function search(User $user, array $params): array
    {
        $cacheKey = $this->buildSearchCacheKey($params);

        return $this->cache->get($cacheKey, function (ItemInterface $item) use ($params, $user) {
            $item->expiresAfter(self::TTL_SEARCH);

            return $this->catalogFields($this->discogsOAuthService->makeAuthenticatedRequest(
                'GET',
                'https://api.discogs.com/database/search',
                $user,
                $params,
            ));
        });
    }

    /**
     * @return array<mixed>
     */
    public function getRelease(User $user, int $id): array
    {
        return $this->cache->get("catalog_v3_release_{$id}", function (ItemInterface $item) use ($id, $user) {
            $item->expiresAfter(self::TTL_RELEASE);

            return $this->catalogFields($this->discogsOAuthService->makeAuthenticatedRequest(
                'GET',
                "https://api.discogs.com/releases/{$id}",
                $user,
            ));
        });
    }

    /**
     * @return array<mixed>
     */
    public function getMarketplaceStats(User $user, int $id): array
    {
        return $this->cache->get("catalog_v3_market_{$id}", function (ItemInterface $item) use ($id, $user) {
            $item->expiresAfter(self::TTL_MARKETPLACE_STATS);

            return $this->catalogFields($this->discogsOAuthService->makeAuthenticatedRequest(
                'GET',
                "https://api.discogs.com/marketplace/stats/{$id}",
                $user,
            ));
        });
    }

    /**
     * @param array<mixed> $data
     *
     * @return array<mixed>
     */
    private function catalogFields(array $data): array
    {
        unset($data['user_data'], $data['user_rating']);
        foreach ($data['results'] ?? [] as $index => $result) {
            unset($data['results'][$index]['user_data'], $data['results'][$index]['user_rating']);
        }

        return $data;
    }

    /**
     * @param array<string, int|string> $params
     */
    private function buildSearchCacheKey(array $params): string
    {
        ksort($params);
        $normalizedQuery = http_build_query($params);

        return 'catalog_v2_search_'.hash('sha256', $normalizedQuery);
    }
}
