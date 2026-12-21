<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\User;
use App\Enum\RecordStatus;
use App\Repository\VinylRepository;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Contracts\Cache\CacheInterface;
use Symfony\Contracts\Cache\ItemInterface;
use Throwable;

final readonly class RecommendationService
{
    public function __construct(
        private VinylRepository $vinylRepository,
        private DiscogsOAuthService $discogsService,
        private CacheInterface $cache,
        private LoggerInterface $logger,
    ) {
    }

    /**
     * Get personalized recommendations for a user.
     *
     * @return array<int, array{discogsId: int, score: float, reason: string, data: array}>
     */
    public function getRecommendations(User $user, int $limit = 20): array
    {
        $cacheKey = 'recommendations_user_'.$user->getId();

        return $this->cache->get($cacheKey, function (ItemInterface $item) use ($user, $limit) {
            $item->expiresAfter(3600); // 1 hour cache

            try {
                // Get user's collection profile
                $profile = $this->buildUserProfile($user);

                if (empty($profile['genres']) && empty($profile['artists'])) {
                    return [];
                }

                $recommendations = [];

                // 1. Content-based recommendations via Discogs
                $contentBased = $this->getContentBasedRecommendations($user, $profile, $limit);
                foreach ($contentBased as $rec) {
                    $recommendations[$rec['discogsId']] = $rec;
                }

                // 2. Collaborative filtering (find similar users)
                $collaborative = $this->getCollaborativeRecommendations($user, $profile, intdiv($limit, 2));
                foreach ($collaborative as $rec) {
                    if (!isset($recommendations[$rec['discogsId']])) {
                        $recommendations[$rec['discogsId']] = $rec;
                    } else {
                        // Boost score if recommended by both methods
                        $recommendations[$rec['discogsId']]['score'] *= 1.5;
                    }
                }

                // 3. Sort by score and limit
                usort($recommendations, static fn ($a, $b) => $b['score'] <=> $a['score']);
                $recommendations = \array_slice($recommendations, 0, $limit);

                // 4. Normalize scores to 0.0-1.0 range
                if (!empty($recommendations)) {
                    $maxScore = $recommendations[0]['score'];
                    if ($maxScore > 0) {
                        $recommendations = array_map(
                            static fn ($rec) => array_merge($rec, ['score' => $rec['score'] / $maxScore]),
                            $recommendations,
                        );
                    }
                }

                return $recommendations;
            } catch (TooManyRequestsHttpException $e) {
                throw $e;
            } catch (Throwable $e) {
                $this->logger->error('RecommendationService: Failed to generate recommendations', [
                    'error' => $e->getMessage(),
                ]);

                return [];
            }
        });
    }

    /**
     * Build user profile from their collection.
     */
    private function buildUserProfile(User $user): array
    {
        $vinyls = $this->vinylRepository->findAllByUser($user, RecordStatus::OWNED);

        $genres = [];
        $artists = [];
        $decades = [];
        $labels = [];

        foreach ($vinyls as $vinyl) {
            // Genres
            if ($vinyl->getGenre()) {
                $genreList = explode(',', $vinyl->getGenre());
                foreach ($genreList as $genre) {
                    $genre = trim($genre);
                    if ('' !== $genre) {
                        $genres[$genre] = ($genres[$genre] ?? 0) + 1;
                    }
                }
            }

            // Artists
            if ($vinyl->getArtist()) {
                $artist = $vinyl->getArtist();
                $artists[$artist] = ($artists[$artist] ?? 0) + 1;
            }

            // Decades
            if ($vinyl->getYear()) {
                $decade = (int) (floor($vinyl->getYear() / 10) * 10);
                $decades[$decade] = ($decades[$decade] ?? 0) + 1;
            }

            // Labels
            if ($vinyl->getLabel()) {
                $label = $vinyl->getLabel();
                $labels[$label] = ($labels[$label] ?? 0) + 1;
            }
        }

        // Sort by frequency
        arsort($genres);
        arsort($artists);
        arsort($decades);
        arsort($labels);

        return [
            'genres' => $genres,
            'artists' => $artists,
            'decades' => $decades,
            'labels' => $labels,
            'collectionSize' => \count($vinyls),
        ];
    }

    /**
     * Get content-based recommendations via Discogs search.
     */
    private function getContentBasedRecommendations(User $user, array $profile, int $limit): array
    {
        $recommendations = [];
        $ownedDiscogsIds = $this->getOwnedDiscogsIds($user);

        // Top 3 genres
        $topGenres = \array_slice(array_keys($profile['genres']), 0, 3);

        foreach ($topGenres as $genre) {
            try {
                $results = $this->searchDiscogs($user, [
                    'genre' => $genre,
                    'per_page' => 10,
                ]);

                foreach ($results as $result) {
                    if (!isset($result['id']) || \in_array($result['id'], $ownedDiscogsIds, true)) {
                        continue;
                    }

                    $score = $this->calculateContentScore($result, $profile);

                    $recommendations[] = [
                        'discogsId' => $result['id'],
                        'score' => $score,
                        'reason' => "Basé sur votre goût pour le {$genre}",
                        'data' => $result,
                    ];
                }
            } catch (TooManyRequestsHttpException $e) {
                throw $e;
            } catch (Throwable $e) {
                $this->logger->warning('Failed to fetch Discogs recommendations', [
                    'genre' => $genre,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return $recommendations;
    }

    /**
     * Get collaborative recommendations (similar users).
     */
    private function getCollaborativeRecommendations(User $user, array $profile, int $limit): array
    {
        // Find users with similar taste (Jaccard similarity on top genres)
        $similarUsers = $this->findSimilarUsers($user, $profile);

        $recommendations = [];
        $ownedDiscogsIds = $this->getOwnedDiscogsIds($user);

        if (!$similarUsers) {
            return [];
        }

        $candidates = $this->vinylRepository->createQueryBuilder('v')
            ->select('v.discogsId AS id, v.title, v.artist, v.year, v.coverUrl AS cover_image')
            ->where('IDENTITY(v.user) IN (:users)')
            ->andWhere('v.status = :status AND v.discogsId IS NOT NULL')
            ->setParameter('users', $similarUsers)
            ->setParameter('status', RecordStatus::OWNED)
            ->orderBy('v.addedDate', 'DESC')
            ->setMaxResults(200)
            ->getQuery()->getArrayResult();
        foreach ($candidates as $record) {
            $id = (int) $record['id'];
            if (\in_array($id, $ownedDiscogsIds, true) || isset($recommendations[$id])) {
                continue;
            }

            $recommendations[$id] = [
                'discogsId' => $id,
                'score' => 5.0,
                'reason' => 'Parce que des collectionneurs aux goûts similaires possèdent ce vinyle',
                'data' => $record,
            ];
            if (\count($recommendations) >= $limit) {
                break;
            }
        }

        return array_values($recommendations);
    }

    /**
     * Find users with similar collection profiles.
     */
    private function findSimilarUsers(User $user, array $profile): array
    {
        // Get all users (excluding current)
        $qb = $this->vinylRepository->createQueryBuilder('v')
            ->select('IDENTITY(v.user) as userId')
            ->where('v.user != :user')
            ->andWhere('v.status = :status')
            ->setParameter('user', $user)
            ->setParameter('status', RecordStatus::OWNED)
            ->groupBy('v.user')
            ->having('COUNT(v.id) >= 5') // At least 5 vinyls
            ->setMaxResults(20);

        $results = $qb->getQuery()->getResult();

        if (!$results) {
            return [];
        }

        $rows = $this->vinylRepository->createQueryBuilder('v')
            ->select('DISTINCT IDENTITY(v.user) AS ownerId, v.genre AS genre')
            ->where('IDENTITY(v.user) IN (:users) AND v.status = :status AND v.genre IS NOT NULL')
            ->setParameter('users', array_column($results, 'userId'))
            ->setParameter('status', RecordStatus::OWNED)
            ->getQuery()->getArrayResult();
        $profiles = [];
        foreach ($rows as $row) {
            foreach (explode(',', $row['genre']) as $genre) {
                if ('' !== trim($genre)) {
                    $profiles[$row['ownerId']][trim($genre)] = true;
                }
            }
        }
        $similarities = [];
        foreach ($profiles as $id => $genres) {
            $similarity = $this->calculateJaccardSimilarity(array_keys($profile['genres']), array_keys($genres));
            if ($similarity > 0.2) {
                $similarities[] = ['user' => $id, 'similarity' => $similarity];
            }
        }

        // Sort by similarity
        usort($similarities, static fn ($a, $b) => $b['similarity'] <=> $a['similarity']);

        return \array_slice(array_column($similarities, 'user'), 0, 5);
    }

    /**
     * Calculate Jaccard similarity between two sets.
     */
    private function calculateJaccardSimilarity(array $set1, array $set2): float
    {
        $intersection = \count(array_intersect($set1, $set2));
        $union = \count(array_unique(array_merge($set1, $set2)));

        return $union > 0 ? $intersection / $union : 0.0;
    }

    /**
     * Calculate content-based score for a release.
     */
    private function calculateContentScore(array $release, array $profile): float
    {
        $score = 5.0; // Base score

        // Boost for matching genres (log-dampened to avoid huge scores)
        if (isset($release['genre']) && \is_array($release['genre'])) {
            foreach ($release['genre'] as $genre) {
                if (isset($profile['genres'][$genre])) {
                    $score += log1p($profile['genres'][$genre]) * 0.5;
                }
            }
        }

        // Boost for matching decade (log-dampened)
        if (isset($release['year'])) {
            $decade = (int) (floor($release['year'] / 10) * 10);
            if (isset($profile['decades'][$decade])) {
                $score += log1p($profile['decades'][$decade]) * 0.3;
            }
        }

        return $score;
    }

    /**
     * Search Discogs API.
     */
    private function searchDiscogs(User $user, array $params): array
    {
        try {
            $response = $this->discogsService->makeAuthenticatedRequest(
                'GET',
                'https://api.discogs.com/database/search',
                $user,
                $params,
            );

            return $response['results'] ?? [];
        } catch (TooManyRequestsHttpException $e) {
            throw $e;
        } catch (Throwable $e) {
            $this->logger->error('Discogs search failed', [
                'error' => $e->getMessage(),
            ]);

            return [];
        }
    }

    /**
     * Get all Discogs IDs owned by the user.
     */
    private function getOwnedDiscogsIds(User $user): array
    {
        $vinyls = $this->vinylRepository->findAllByUser($user);

        return array_filter(array_map(
            static fn ($vinyl) => $vinyl->getDiscogsId(),
            $vinyls,
        ));
    }
}
