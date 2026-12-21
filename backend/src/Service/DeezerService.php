<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\Vinyl;
use Psr\Log\LoggerInterface;
use RuntimeException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Contracts\Cache\CacheInterface;
use Symfony\Contracts\Cache\ItemInterface;
use Throwable;

class DeezerService
{
    private const DEEZER_API_BASE = 'https://api.deezer.com';

    private const PREVIEW_CACHE_TTL = 300;

    private const PREVIEW_EXPIRY_MARGIN = 30;

    public function __construct(
        private readonly MusicHttpClient $httpClient,
        private readonly CacheInterface $cache,
        private readonly LoggerInterface $logger,
        private readonly bool $deezerAudioEnabled,
    ) {
    }

    public function isAudioEnabled(): bool
    {
        return $this->deezerAudioEnabled;
    }

    /**
     * Search Deezer for a track preview URL.
     *
     * @return array{previewUrl: ?string, trackId: ?int}
     */
    public function searchTrackPreview(string $artist, string $trackTitle, ?int $owner = null, bool $refresh = false): array
    {
        if (!$this->deezerAudioEnabled) {
            return ['previewUrl' => null, 'trackId' => null];
        }

        // Simple query: "artist title" — Deezer advanced syntax (artist:"X" track:"Y") no longer works
        $query = \sprintf('%s %s', $this->sanitize($artist), $this->sanitize($trackTitle));
        $cacheKey = 'deezer_search_v2_'.md5($query);

        return $this->cache->get($cacheKey, function (ItemInterface $item) use ($query, $owner) {
            try {
                $response = $this->httpClient->request('GET', self::DEEZER_API_BASE.'/search', [
                    'query' => ['q' => $query],
                ], $owner);

                $data = $response->toArray(false);
                if (isset($data['error']) || !isset($data['data']) || !\is_array($data['data'])) {
                    throw new RuntimeException('Invalid Deezer response');
                }

                if (empty($data['data'])) {
                    $item->expiresAfter(60);

                    return ['previewUrl' => null, 'trackId' => null];
                }

                $firstResult = $data['data'][0];

                return [
                    'previewUrl' => $this->cachePreview($item, $firstResult['preview'] ?? null),
                    'trackId' => $firstResult['id'] ?? null,
                ];
            } catch (TooManyRequestsHttpException $e) {
                throw $e;
            } catch (Throwable $e) {
                $this->logger->warning('Deezer API search failed', [
                    'exception' => $e::class,
                ]);

                throw new RuntimeException('Preview lookup failed', 0, $e);
            }
        }, $refresh ? \INF : null);
    }

    /**
     * Enrich all tracks of a vinyl with Deezer preview URLs.
     *
     * @return int Number of tracks enriched
     */
    public function enrichVinylTracks(Vinyl $vinyl): int
    {
        $enriched = 0;
        $artist = $vinyl->getArtist();

        foreach ($vinyl->getTracks() as $track) {
            if (null !== $track->getDeezerPreviewUrl()) {
                continue; // Already has preview
            }

            $result = $this->searchTrackPreview($artist, $track->getTitle());

            if (null !== $result['previewUrl']) {
                $track->setDeezerPreviewUrl($result['previewUrl']);
                $track->setDeezerTrackId($result['trackId']);
                ++$enriched;

                $this->logger->info('Track enriched with Deezer preview', [
                    'vinyl' => $vinyl->getTitle(),
                    'track' => $track->getTitle(),
                    'deezerTrackId' => $result['trackId'],
                ]);
            }
        }

        return $enriched;
    }

    /**
     * Search Deezer for albums/releases and return tracks with preview URLs.
     *
     * @return array<array{deezerAlbumId: int, title: string, artist: string, coverUrl: string|null, tracks: array<array{title: string, audioUrl: string, deezerTrackId: int}>}>
     */
    public function searchAlbums(string $query): array
    {
        if (!$this->deezerAudioEnabled) {
            return [];
        }

        $cacheKey = 'deezer_album_search_'.md5($query);

        return $this->cache->get($cacheKey, function (ItemInterface $item) use ($query) {
            $item->expiresAfter(600); // 10 minutes cache for search

            try {
                $response = $this->httpClient->request('GET', self::DEEZER_API_BASE.'/search/album', [
                    'query' => ['q' => $query, 'limit' => 3],
                ]);

                $data = $response->toArray(false);

                if (empty($data['data'])) {
                    $item->expiresAfter(60);

                    return [];
                }

                $results = [];

                foreach (\array_slice($data['data'], 0, 3) as $album) {
                    $albumId = $album['id'] ?? null;
                    if (!$albumId) {
                        continue;
                    }

                    // Fetch album tracklist
                    $tracklistResponse = $this->httpClient->request('GET', self::DEEZER_API_BASE."/album/{$albumId}/tracks");
                    $tracklistData = $tracklistResponse->toArray(false);

                    $tracks = [];
                    foreach ($tracklistData['data'] ?? [] as $track) {
                        $previewUrl = $track['preview'] ?? null;
                        if (!empty($previewUrl)) {
                            $tracks[] = [
                                'title' => $track['title'] ?? 'Unknown',
                                'audioUrl' => $previewUrl,
                                'deezerTrackId' => (int) ($track['id'] ?? 0),
                            ];
                        }
                    }

                    if (empty($tracks)) {
                        continue;
                    }

                    $results[] = [
                        'deezerAlbumId' => (int) $albumId,
                        'title' => $album['title'] ?? 'Unknown',
                        'artist' => $album['artist']['name'] ?? 'Unknown',
                        'coverUrl' => $album['cover_medium'] ?? $album['cover_small'] ?? null,
                        'tracks' => $tracks,
                    ];
                }

                if (empty($results)) {
                    $item->expiresAfter(60);
                }

                return $results;
            } catch (TooManyRequestsHttpException $e) {
                throw $e;
            } catch (Throwable $e) {
                $this->logger->warning('Deezer album search failed', [
                    'exception' => $e::class,
                ]);

                $item->expiresAfter(60);

                return [];
            }
        });
    }

    /**
     * Search Deezer for tracks directly (single request per query).
     *
     * @return array<array{title: string, artist: string, audioUrl: string, coverUrl: string|null, deezerTrackId: int}>
     */
    public function searchTracks(string $query, int $limit = 25): array
    {
        if (!$this->deezerAudioEnabled) {
            return [];
        }

        $cacheKey = 'deezer_track_search_'.md5($query.'_'.$limit);

        return $this->cache->get($cacheKey, function (ItemInterface $item) use ($query, $limit) {
            $item->expiresAfter(600); // 10 minutes cache

            try {
                $response = $this->httpClient->request('GET', self::DEEZER_API_BASE.'/search', [
                    'query' => ['q' => $query, 'limit' => $limit],
                    'timeout' => 10,
                ]);

                $data = $response->toArray(false);

                if (empty($data['data'])) {
                    $item->expiresAfter(60);

                    return [];
                }

                $tracks = [];
                foreach ($data['data'] as $result) {
                    $previewUrl = $result['preview'] ?? null;
                    if (empty($previewUrl)) {
                        continue;
                    }

                    $tracks[] = [
                        'title' => $result['title'] ?? 'Unknown',
                        'artist' => $result['artist']['name'] ?? 'Unknown',
                        'audioUrl' => $previewUrl,
                        'coverUrl' => $result['album']['cover_medium'] ?? $result['album']['cover_small'] ?? null,
                        'deezerTrackId' => (int) ($result['id'] ?? 0),
                    ];
                }

                if (empty($tracks)) {
                    $item->expiresAfter(60);
                }

                return $tracks;
            } catch (TooManyRequestsHttpException $e) {
                throw $e;
            } catch (Throwable $e) {
                $this->logger->warning('Deezer track search failed', [
                    'exception' => $e::class,
                ]);

                $item->expiresAfter(60);

                return [];
            }
        });
    }

    /**
     * Get a preview URL for a known Deezer track ID.
     *
     * Cache only within the validity of the provider's signed URL.
     */
    public function getTrackPreviewById(int $trackId, ?int $owner = null, bool $refresh = false): ?string
    {
        if (!$this->deezerAudioEnabled) {
            return null;
        }

        $cacheKey = 'deezer_preview_v3_'.$trackId;

        return $this->cache->get($cacheKey, function (ItemInterface $item) use ($trackId, $owner) {
            try {
                $response = $this->httpClient->request('GET', self::DEEZER_API_BASE."/track/{$trackId}", [], $owner);
                $data = $response->toArray(false);

                return $this->cachePreview($item, $data['preview'] ?? null);
            } catch (TooManyRequestsHttpException $e) {
                throw $e;
            } catch (Throwable $e) {
                $this->logger->warning('Deezer track fetch failed', [
                    'trackId' => $trackId,
                    'exception' => $e::class,
                ]);

                $item->expiresAfter(60);

                return null;
            }
        }, $refresh ? \INF : null);
    }

    public static function previewExpiresAt(?string $previewUrl): ?int
    {
        if (null === $previewUrl) {
            return null;
        }

        parse_str((string) parse_url($previewUrl, \PHP_URL_QUERY), $params);
        $token = $params['hdnea'] ?? $params['hdnts'] ?? null;
        if (!\is_string($token) || 1 !== preg_match('/(?:^|~)exp=(\d{1,12})(?:~|$)/', $token, $match)) {
            return null;
        }

        return (int) $match[1];
    }

    private function cachePreview(ItemInterface $item, mixed $previewUrl): ?string
    {
        if (!\is_string($previewUrl) || '' === $previewUrl) {
            $item->expiresAfter(60);

            return null;
        }

        $expiresAt = self::previewExpiresAt($previewUrl);
        $ttl = null === $expiresAt
            ? self::PREVIEW_CACHE_TTL
            : min(self::PREVIEW_CACHE_TTL, $expiresAt - time() - self::PREVIEW_EXPIRY_MARGIN);
        if ($ttl <= 0) {
            $item->expiresAfter(5);

            return null;
        }

        $item->expiresAfter($ttl);

        return $previewUrl;
    }

    /**
     * Reuse the metered search and cache for every unique query.
     *
     * @param array<string> $queries
     *
     * @return array<array{title: string, artist: string, audioUrl: string, coverUrl: string|null, deezerTrackId: int}>
     */
    public function searchTracksBatch(array $queries, int $limitPerQuery = 25): array
    {
        $allTracks = [];
        foreach (\array_slice(array_unique($queries), 0, 5) as $query) {
            $allTracks = array_merge($allTracks, $this->searchTracks($query, $limitPerQuery));
        }

        return $allTracks;
    }

    private function sanitize(string $input): string
    {
        // Remove quotes and special characters that break Deezer search
        return preg_replace('/["\']/', '', trim($input));
    }
}
