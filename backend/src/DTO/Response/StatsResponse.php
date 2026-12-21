<?php

declare(strict_types=1);

namespace App\DTO\Response;

use JsonSerializable;

final class StatsResponse implements JsonSerializable
{
    /**
     * @param array<array{name: string, count: int}> $topGenres
     * @param array<string, int> $conditionDistribution
     * @param array<array{name: string, count: int}> $colorDistribution
     * @param array<array{name: string, count: int}> $decadeDistribution
     * @param array<array{name: string, count: int}> $topArtists
     * @param array<array{name: string, count: int}> $topLabels
     * @param array<array{month: string, count: int, spent: float, value: float}> $acquisitionTimeline
     * @param array<array{title: string, artist: string, coverUrl: ?string, price: float}> $mostValuableVinyls
     * @param array{over50: int, over100: int, over200: int} $rarityTiers
     * @param array<int, int> $ratingDistribution
     * @param array{totalValue: float, count: int, topGenres: array<array{name: string, count: int}>} $wishlistInsights
     * @param array<array{genre: string, avgPrice: float, count: int}> $priceByGenre
     */
    public function __construct(
        public readonly int $totalCount,
        public readonly int $wishlistCount,
        public readonly float $totalValue,
        public readonly float $totalSpent,
        public readonly float $profit,
        public readonly array $topGenres,
        public readonly array $conditionDistribution,
        public readonly int $totalTracks = 0,
        public readonly int $totalListeningMinutes = 0,
        public readonly array $colorDistribution = [],
        public readonly array $decadeDistribution = [],
        public readonly array $topArtists = [],
        public readonly float $avgPrice = 0,
        public readonly array $topLabels = [],
        public readonly array $acquisitionTimeline = [],
        public readonly array $mostValuableVinyls = [],
        public readonly array $rarityTiers = ['over50' => 0, 'over100' => 0, 'over200' => 0],
        public readonly array $ratingDistribution = [],
        public readonly float $avgRating = 0,
        public readonly array $wishlistInsights = ['totalValue' => 0, 'count' => 0, 'topGenres' => []],
        public readonly array $priceByGenre = [],
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function jsonSerialize(): array
    {
        return [
            'totalCount' => $this->totalCount,
            'wishlistCount' => $this->wishlistCount,
            'totalValue' => $this->totalValue,
            'totalSpent' => $this->totalSpent,
            'profit' => $this->profit,
            'topGenres' => $this->topGenres,
            'conditionDistribution' => $this->conditionDistribution,
            'totalTracks' => $this->totalTracks,
            'totalListeningMinutes' => $this->totalListeningMinutes,
            'colorDistribution' => $this->colorDistribution,
            'decadeDistribution' => $this->decadeDistribution,
            'topArtists' => $this->topArtists,
            'avgPrice' => $this->avgPrice,
            'topLabels' => $this->topLabels,
            'acquisitionTimeline' => $this->acquisitionTimeline,
            'mostValuableVinyls' => $this->mostValuableVinyls,
            'rarityTiers' => $this->rarityTiers,
            'ratingDistribution' => $this->ratingDistribution,
            'avgRating' => $this->avgRating,
            'wishlistInsights' => $this->wishlistInsights,
            'priceByGenre' => $this->priceByGenre,
        ];
    }
}
