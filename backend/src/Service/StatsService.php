<?php

declare(strict_types=1);

namespace App\Service;

use App\DTO\Response\StatsResponse;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use App\Enum\VinylCondition;
use App\Repository\VinylRepository;
use Symfony\Contracts\Cache\CacheInterface;
use Symfony\Contracts\Cache\ItemInterface;

final class StatsService
{
    private const TOP_GENRES_LIMIT = 5;

    private const TOP_ARTISTS_LIMIT = 5;

    private const TOP_COLORS_LIMIT = 5;

    private const TOP_LABELS_LIMIT = 5;

    private const TOP_VALUABLE_LIMIT = 5;

    private const PRICE_BY_GENRE_LIMIT = 8;

    private const STATS_CACHE_TTL = 300; // 5 minutes

    public function __construct(
        private readonly VinylRepository $vinylRepository,
        private readonly CacheInterface $cache,
    ) {
    }

    public function invalidateStatsCache(User $user): void
    {
        $this->cache->delete('stats_user_'.$user->getId());
    }

    public function getStatsForUser(User $user): StatsResponse
    {
        return $this->cache->get(
            'stats_user_'.$user->getId(),
            fn (ItemInterface $item) => $this->computeStatsForUser($user, $item),
        );
    }

    private function computeStatsForUser(User $user, ItemInterface $item): StatsResponse
    {
        $item->expiresAfter(self::STATS_CACHE_TTL);

        $counts = $this->vinylRepository->countByStatusForUser($user);
        $values = $this->vinylRepository->calculateValuesForUser($user);
        $genreDistribution = $this->vinylRepository->getGenreDistributionForUser($user, RecordStatus::OWNED);

        // Get top genres
        $topGenres = [];
        $count = 0;
        foreach ($genreDistribution as $name => $genreCount) {
            if ($count >= self::TOP_GENRES_LIMIT) {
                break;
            }
            $topGenres[] = ['name' => $name, 'count' => $genreCount];
            ++$count;
        }

        // Get all owned vinyls for additional stats (eager-loads tracks to avoid N+1)
        $vinyls = $this->vinylRepository->findAllByUserWithTracks($user, RecordStatus::OWNED);

        // Wishlist summaries only need genre and price.
        $wishlistVinyls = $this->vinylRepository->findAllByUser($user, RecordStatus::WISHLIST);

        // Get condition distribution from already fetched vinyls
        $conditionDistribution = $this->getConditionDistributionFromVinyls($vinyls);

        // Calculate all stats in a single pass
        $totalTracks = 0;
        $totalListeningMinutes = 0;
        $colorCounts = [];
        $decadeCounts = [];
        $artistCounts = [];
        $labelCounts = [];
        $totalPrices = 0;
        $priceCount = 0;
        $rarityTiers = ['over50' => 0, 'over100' => 0, 'over200' => 0];
        $ratingCounts = [1 => 0, 2 => 0, 3 => 0, 4 => 0, 5 => 0];
        $totalRating = 0;
        $ratingCount = 0;
        $monthlyData = [];
        $valuableVinyls = [];
        $genrePrices = [];

        foreach ($vinyls as $vinyl) {
            // Count tracks and calculate duration
            foreach ($vinyl->getTracks() as $track) {
                ++$totalTracks;
                $duration = $track->getDuration();
                if (null !== $duration) {
                    $totalListeningMinutes += $this->parseDurationToMinutes($duration);
                }
            }

            // Color distribution
            $color = $vinyl->getColor();
            if (null !== $color && '' !== $color) {
                $colorKey = $this->normalizeColor($color);
                $colorCounts[$colorKey] = ($colorCounts[$colorKey] ?? 0) + 1;
            }

            // Decade distribution
            $year = $vinyl->getYear();
            if (null !== $year) {
                $decade = (string) (floor($year / 10) * 10).'s';
                $decadeCounts[$decade] = ($decadeCounts[$decade] ?? 0) + 1;
            }

            // Artist distribution
            $artist = $vinyl->getArtist();
            if ('' !== $artist) {
                $artistCounts[$artist] = ($artistCounts[$artist] ?? 0) + 1;
            }

            // Label distribution
            $label = $vinyl->getLabel();
            if (null !== $label && '' !== $label) {
                $labelCounts[$label] = ($labelCounts[$label] ?? 0) + 1;
            }

            // Price stats
            $price = $vinyl->getEstimatedPrice();
            if (null !== $price && $price > 0) {
                $totalPrices += $price;
                ++$priceCount;

                // Rarity tiers
                if ($price >= 200) {
                    ++$rarityTiers['over200'];
                }
                if ($price >= 100) {
                    ++$rarityTiers['over100'];
                }
                if ($price >= 50) {
                    ++$rarityTiers['over50'];
                }

                // Track valuable vinyls
                $valuableVinyls[] = [
                    'title' => $vinyl->getTitle(),
                    'artist' => $vinyl->getArtist(),
                    'coverUrl' => $vinyl->getCoverUrl(),
                    'price' => (float) $price,
                ];
            }

            // Rating distribution
            $rating = $vinyl->getRating();
            if (null !== $rating && $rating >= 1 && $rating <= 5) {
                ++$ratingCounts[$rating];
                $totalRating += $rating;
                ++$ratingCount;
            }

            // Acquisition timeline (by month)
            $addedDate = $vinyl->getAddedDate();
            $monthKey = $addedDate->format('Y-m');
            if (!isset($monthlyData[$monthKey])) {
                $monthlyData[$monthKey] = ['count' => 0, 'spent' => 0.0, 'value' => 0.0];
            }
            ++$monthlyData[$monthKey]['count'];
            $paidPrice = $vinyl->getPaidPrice();
            if (null !== $paidPrice) {
                $monthlyData[$monthKey]['spent'] += (float) $paidPrice;
            }
            if (null !== $price) {
                $monthlyData[$monthKey]['value'] += (float) $price;
            }

            // Price by genre
            $genre = $vinyl->getGenre();
            $paidForGenre = $vinyl->getPaidPrice();
            if (null !== $genre && '' !== $genre && null !== $paidForGenre && $paidForGenre > 0) {
                $mainGenre = explode(',', $genre)[0];
                $mainGenre = trim($mainGenre);
                if (!isset($genrePrices[$mainGenre])) {
                    $genrePrices[$mainGenre] = ['total' => 0.0, 'count' => 0];
                }
                $genrePrices[$mainGenre]['total'] += (float) $paidForGenre;
                ++$genrePrices[$mainGenre]['count'];
            }
        }

        // Sort and limit color distribution
        arsort($colorCounts);
        $colorDistribution = [];
        $count = 0;
        foreach ($colorCounts as $color => $colorCount) {
            if ($count >= self::TOP_COLORS_LIMIT) {
                break;
            }
            $colorDistribution[] = ['name' => $color, 'count' => $colorCount];
            ++$count;
        }

        // Sort and limit decade distribution
        ksort($decadeCounts);
        $decadeDistribution = [];
        foreach ($decadeCounts as $decade => $decadeCount) {
            $decadeDistribution[] = ['name' => $decade, 'count' => $decadeCount];
        }

        // Sort and limit artist distribution
        arsort($artistCounts);
        $topArtists = [];
        $count = 0;
        foreach ($artistCounts as $artist => $artistCount) {
            if ($count >= self::TOP_ARTISTS_LIMIT) {
                break;
            }
            $topArtists[] = ['name' => $artist, 'count' => $artistCount];
            ++$count;
        }

        // Sort and limit label distribution
        arsort($labelCounts);
        $topLabels = [];
        $count = 0;
        foreach ($labelCounts as $label => $labelCount) {
            if ($count >= self::TOP_LABELS_LIMIT) {
                break;
            }
            $topLabels[] = ['name' => $label, 'count' => $labelCount];
            ++$count;
        }

        // Build acquisition timeline (sorted by month)
        ksort($monthlyData);
        $acquisitionTimeline = [];
        $cumulativeSpent = 0.0;
        $cumulativeValue = 0.0;
        foreach ($monthlyData as $month => $data) {
            $cumulativeSpent += $data['spent'];
            $cumulativeValue += $data['value'];
            $acquisitionTimeline[] = [
                'month' => $month,
                'count' => $data['count'],
                'spent' => round($cumulativeSpent, 2),
                'value' => round($cumulativeValue, 2),
            ];
        }

        // Sort and limit most valuable vinyls
        usort($valuableVinyls, static fn ($a, $b) => $b['price'] <=> $a['price']);
        $mostValuableVinyls = \array_slice($valuableVinyls, 0, self::TOP_VALUABLE_LIMIT);

        // Average price & rating
        $avgPrice = $priceCount > 0 ? $totalPrices / $priceCount : 0;
        $avgRating = $ratingCount > 0 ? round($totalRating / $ratingCount, 1) : 0;

        // Wishlist insights
        $wishlistInsights = $this->getWishlistInsights($wishlistVinyls);

        // Price by genre
        $priceByGenre = [];
        foreach ($genrePrices as $genre => $data) {
            $priceByGenre[] = [
                'genre' => $genre,
                'avgPrice' => round($data['total'] / $data['count'], 2),
                'count' => $data['count'],
            ];
        }
        usort($priceByGenre, static fn ($a, $b) => $b['avgPrice'] <=> $a['avgPrice']);
        $priceByGenre = \array_slice($priceByGenre, 0, self::PRICE_BY_GENRE_LIMIT);

        return new StatsResponse(
            totalCount: $counts['owned'],
            wishlistCount: $counts['wishlist'],
            totalValue: $values['totalValue'],
            totalSpent: $values['totalSpent'],
            profit: $values['profit'],
            topGenres: $topGenres,
            conditionDistribution: $conditionDistribution,
            totalTracks: $totalTracks,
            totalListeningMinutes: $totalListeningMinutes,
            colorDistribution: $colorDistribution,
            decadeDistribution: $decadeDistribution,
            topArtists: $topArtists,
            avgPrice: round($avgPrice, 2),
            topLabels: $topLabels,
            acquisitionTimeline: $acquisitionTimeline,
            mostValuableVinyls: $mostValuableVinyls,
            rarityTiers: $rarityTiers,
            ratingDistribution: $ratingCounts,
            avgRating: $avgRating,
            wishlistInsights: $wishlistInsights,
            priceByGenre: $priceByGenre,
        );
    }

    /**
     * @param Vinyl[] $wishlistVinyls
     *
     * @return array{totalValue: float, count: int, topGenres: array<array{name: string, count: int}>}
     */
    private function getWishlistInsights(array $wishlistVinyls): array
    {
        $totalValue = 0.0;
        $genreCounts = [];

        foreach ($wishlistVinyls as $vinyl) {
            $price = $vinyl->getEstimatedPrice();
            if (null !== $price) {
                $totalValue += (float) $price;
            }

            $genre = $vinyl->getGenre();
            if (null !== $genre && '' !== $genre) {
                $mainGenre = trim(explode(',', $genre)[0]);
                $genreCounts[$mainGenre] = ($genreCounts[$mainGenre] ?? 0) + 1;
            }
        }

        arsort($genreCounts);
        $topGenres = [];
        $count = 0;
        foreach ($genreCounts as $name => $genreCount) {
            if ($count >= 3) {
                break;
            }
            $topGenres[] = ['name' => $name, 'count' => $genreCount];
            ++$count;
        }

        return [
            'totalValue' => round($totalValue, 2),
            'count' => \count($wishlistVinyls),
            'topGenres' => $topGenres,
        ];
    }

    /**
     * @param Vinyl[] $vinyls
     *
     * @return array<string, int>
     */
    private function getConditionDistributionFromVinyls(array $vinyls): array
    {
        $distribution = [];
        foreach (VinylCondition::cases() as $condition) {
            $distribution[$condition->value] = 0;
        }

        foreach ($vinyls as $vinyl) {
            $condition = $vinyl->getCondition();
            if (null !== $condition) {
                ++$distribution[$condition->value];
            }
        }

        return $distribution;
    }

    /**
     * Parse duration string (MM:SS or H:MM:SS) to total minutes.
     */
    private function parseDurationToMinutes(string $duration): int
    {
        $parts = explode(':', $duration);
        $count = \count($parts);

        if (2 === $count) {
            // MM:SS format
            $minutes = (int) $parts[0];
            $seconds = (int) $parts[1];

            return $minutes + (int) round($seconds / 60);
        } elseif (3 === $count) {
            // H:MM:SS format
            $hours = (int) $parts[0];
            $minutes = (int) $parts[1];
            $seconds = (int) $parts[2];

            return ($hours * 60) + $minutes + (int) round($seconds / 60);
        }

        return 0;
    }

    /**
     * Normalize color names for grouping.
     */
    private function normalizeColor(string $color): string
    {
        $color = strtolower(trim($color));

        // Common color mappings for French
        $colorMap = [
            'noir' => 'Noir',
            'black' => 'Noir',
            'blanc' => 'Blanc',
            'white' => 'Blanc',
            'rouge' => 'Rouge',
            'red' => 'Rouge',
            'bleu' => 'Bleu',
            'blue' => 'Bleu',
            'vert' => 'Vert',
            'green' => 'Vert',
            'jaune' => 'Jaune',
            'yellow' => 'Jaune',
            'orange' => 'Orange',
            'violet' => 'Violet',
            'purple' => 'Violet',
            'rose' => 'Rose',
            'pink' => 'Rose',
            'gris' => 'Gris',
            'grey' => 'Gris',
            'gray' => 'Gris',
            'marron' => 'Marron',
            'brown' => 'Marron',
            'transparent' => 'Transparent',
            'clear' => 'Transparent',
            'multicolore' => 'Multicolore',
            'multicolor' => 'Multicolore',
            'splatter' => 'Splatter',
            'picture' => 'Picture Disc',
            'picture disc' => 'Picture Disc',
            'gold' => 'Or',
            'or' => 'Or',
            'silver' => 'Argent',
            'argent' => 'Argent',
        ];

        return $colorMap[$color] ?? ucfirst($color);
    }
}
