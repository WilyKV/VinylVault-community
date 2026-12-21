<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\CommunityVinyl;
use JsonSerializable;

final class CommunityVinylResponse implements JsonSerializable
{
    public function __construct(
        public readonly int $id,
        public readonly string $barcode,
        public readonly string $title,
        public readonly string $artist,
        public readonly ?int $year,
        public readonly ?string $label,
        public readonly ?string $genre,
        public readonly ?string $coverUrl,
        public readonly ?array $tracks,
        public readonly string $createdAt,
    ) {
    }

    public static function fromEntity(CommunityVinyl $entity): self
    {
        return new self(
            id: $entity->getId() ?? 0,
            barcode: $entity->getBarcode(),
            title: $entity->getTitle(),
            artist: $entity->getArtist(),
            year: $entity->getYear(),
            label: $entity->getLabel(),
            genre: $entity->getGenre(),
            coverUrl: $entity->getCoverUrl(),
            tracks: $entity->getTracks(),
            createdAt: $entity->getCreatedAt()->format('Y-m-d\TH:i:s\Z'),
        );
    }

    public function jsonSerialize(): array
    {
        return [
            'id' => $this->id,
            'barcode' => $this->barcode,
            'title' => $this->title,
            'artist' => $this->artist,
            'year' => $this->year,
            'label' => $this->label,
            'genre' => $this->genre,
            'coverUrl' => $this->coverUrl,
            'tracks' => $this->tracks,
            'createdAt' => $this->createdAt,
        ];
    }
}
