<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\BlindTestRound;

final class BlindTestRoundResponse
{
    public function __construct(
        public readonly int $id,
        public readonly int $roundNumber,
        public readonly ?string $audioUrl,
        public readonly bool $isRevealed,
        public readonly ?VinylResponse $vinyl,
        public readonly ?string $externalTitle,
        public readonly ?string $externalArtist,
        public readonly ?string $externalCoverUrl,
        public readonly ?int $deezerTrackId = null,
        public readonly ?string $trackTitle = null,
        public readonly ?string $trackArtist = null,
    ) {
    }

    /**
     * Authenticated endpoint: always include answer details so the host can see them.
     */
    public static function fromEntity(BlindTestRound $round, bool $includeDetails = true): self
    {
        $vinyl = null;
        if ($includeDetails && null !== $round->getVinyl()) {
            $vinyl = VinylResponse::fromEntity($round->getVinyl());
        }

        $trackInfo = self::resolveTrackInfo($round);

        return new self(
            id: $round->getId() ?? 0,
            roundNumber: $round->getRoundNumber(),
            audioUrl: $round->getAudioUrl(),
            isRevealed: $round->isRevealed(),
            vinyl: $vinyl,
            externalTitle: $includeDetails ? $round->getExternalTitle() : null,
            externalArtist: $includeDetails ? $round->getExternalArtist() : null,
            externalCoverUrl: $includeDetails ? $round->getExternalCoverUrl() : null,
            deezerTrackId: $trackInfo['deezerTrackId'],
            trackTitle: $trackInfo['trackTitle'],
            trackArtist: $trackInfo['trackArtist'],
        );
    }

    /**
     * Public version: no audioUrl, answer details only when revealed.
     */
    public static function fromEntityPublic(BlindTestRound $round, bool $includeDetails = true): self
    {
        $revealed = $includeDetails && $round->isRevealed();

        $vinyl = null;
        if ($revealed && null !== $round->getVinyl()) {
            $vinyl = VinylResponse::fromEntity($round->getVinyl());
        }

        $trackInfo = $revealed ? self::resolveTrackInfo($round) : ['deezerTrackId' => null, 'trackTitle' => null, 'trackArtist' => null];

        return new self(
            id: $round->getId() ?? 0,
            roundNumber: $round->getRoundNumber(),
            audioUrl: null,
            isRevealed: $round->isRevealed(),
            vinyl: $vinyl,
            externalTitle: $revealed ? $round->getExternalTitle() : null,
            externalArtist: $revealed ? $round->getExternalArtist() : null,
            externalCoverUrl: $revealed ? $round->getExternalCoverUrl() : null,
            deezerTrackId: $trackInfo['deezerTrackId'],
            trackTitle: $trackInfo['trackTitle'],
            trackArtist: $trackInfo['trackArtist'],
        );
    }

    /**
     * Resolve track info (title, artist, deezerTrackId) by matching audio URL to vinyl tracks.
     *
     * @return array{deezerTrackId: ?int, trackTitle: ?string, trackArtist: ?string}
     */
    private static function resolveTrackInfo(BlindTestRound $round): array
    {
        $result = ['deezerTrackId' => null, 'trackTitle' => null, 'trackArtist' => null];

        if (null === $round->getVinyl()) {
            return $result;
        }

        $roundBasePath = explode('?', $round->getAudioUrl())[0];

        foreach ($round->getVinyl()->getTracks() as $track) {
            if (null === $track->getDeezerPreviewUrl()) {
                continue;
            }

            $trackBasePath = explode('?', $track->getDeezerPreviewUrl())[0];
            if ($trackBasePath === $roundBasePath) {
                $result['trackTitle'] = $track->getTitle();
                $result['trackArtist'] = $round->getVinyl()->getArtist();
                $result['deezerTrackId'] = $track->getDeezerTrackId();
                break;
            }
        }

        return $result;
    }
}
