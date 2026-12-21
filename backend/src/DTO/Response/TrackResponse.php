<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\Track;
use JsonSerializable;

final class TrackResponse implements JsonSerializable
{
    public function __construct(
        public readonly int $id,
        public readonly string $position,
        public readonly string $title,
        public readonly ?string $duration,
        public readonly ?string $deezerPreviewUrl = null,
        public readonly ?int $deezerTrackId = null,
    ) {
    }

    public static function fromEntity(Track $track, bool $includeDeezer = false, bool $includeDeezerTrackId = false): self
    {
        return new self(
            id: $track->getId(),
            position: $track->getPosition(),
            title: $track->getTitle(),
            duration: $track->getDuration(),
            deezerPreviewUrl: $includeDeezer ? $track->getDeezerPreviewUrl() : null,
            deezerTrackId: $includeDeezer || $includeDeezerTrackId ? $track->getDeezerTrackId() : null,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function jsonSerialize(): array
    {
        return [
            'id' => $this->id,
            'position' => $this->position,
            'title' => $this->title,
            'duration' => $this->duration,
            'deezerPreviewUrl' => $this->deezerPreviewUrl,
            'deezerTrackId' => $this->deezerTrackId,
        ];
    }
}
