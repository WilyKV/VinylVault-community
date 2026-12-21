<?php

declare(strict_types=1);

namespace App\Service;

use App\DTO\Response\VinylResponse;
use App\Entity\Vinyl;

final class PublicCollection
{
    private const FIELDS = ['id', 'discogsId', 'title', 'artist', 'year', 'label', 'genre', 'coverUrl', 'status', 'condition', 'addedDate', 'tracks', 'color'];

    /**
     * @param Vinyl[] $vinyls Only records within the link's scope
     * @param array<string, mixed>|null $config
     *
     * @return array<string, mixed>
     */
    public function present(array $vinyls, ?array $config): array
    {
        if (!($config['showBio'] ?? false)) {
            unset($config['bio']);
        }

        $fields = array_flip(self::FIELDS);
        $records = [];
        $artists = [];
        $genres = [];
        $ratings = [];
        $decades = [];
        $value = 0.0;
        foreach ($vinyls as $vinyl) {
            $record = array_intersect_key(VinylResponse::fromEntity($vinyl)->jsonSerialize(), $fields);
            if ($config['showStats'] ?? true) {
                $record['estimatedPrice'] = $vinyl->getEstimatedPrice();
                $value += $vinyl->getEstimatedPrice() ?? 0;
            }
            if (($config['showRatings'] ?? true) && null !== $vinyl->getRating()) {
                $record['rating'] = $vinyl->getRating();
                $ratings[] = $record['rating'];
            }
            if (null !== $vinyl->getYear()) {
                $decades[] = (intdiv($vinyl->getYear(), 10) * 10).'s';
            }
            $artists[] = $vinyl->getArtist();
            foreach (explode(',', $vinyl->getGenre() ?? '') as $genre) {
                if ('' !== trim($genre)) {
                    $genres[] = trim($genre);
                }
            }
            $records[] = $record;
        }

        return [
            'showcaseConfig' => $config,
            'stats' => [
                'totalCount' => \count($records),
                'totalValue' => ($config['showStats'] ?? true) ? $value : null,
                'topGenres' => ($config['showTopGenres'] ?? true) ? $this->top($genres) : [],
            ],
            'showcase' => [
                'topArtists' => ($config['showTopArtists'] ?? true) ? $this->top($artists) : [],
                'recentAdditions' => ($config['showRecentAdditions'] ?? true) ? \array_slice($records, 0, 6) : [],
                'avgRating' => $ratings ? round(array_sum($ratings) / \count($ratings), 1) : 0,
                'ratingDistribution' => array_count_values($ratings),
                'decadeDistribution' => ($config['showStats'] ?? true) ? $this->top($decades) : [],
            ],
            'vinyls' => $records,
        ];
    }

    /**
     * @param string[] $names
     *
     * @return list<array{name: string, count: int}>
     */
    private function top(array $names): array
    {
        $counts = array_count_values($names);
        arsort($counts);
        $result = [];
        foreach (\array_slice($counts, 0, 10, true) as $name => $count) {
            $result[] = ['name' => (string) $name, 'count' => $count];
        }

        return $result;
    }
}
