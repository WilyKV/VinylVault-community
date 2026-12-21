<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\Vinyl;
use DateTimeInterface;
use JsonSerializable;
use Throwable;

final class VinylResponse implements JsonSerializable
{
    public function __construct(
        public readonly int $id,
        public readonly ?int $discogsId,
        public readonly string $title,
        public readonly string $artist,
        public readonly ?int $year,
        public readonly ?string $label,
        public readonly ?string $genre,
        public readonly ?string $coverUrl,
        public readonly ?string $listenUrl,
        public readonly string $status,
        public readonly ?string $condition,
        public readonly ?float $estimatedPrice,
        public readonly ?float $paidPrice,
        public readonly ?string $notes,
        public readonly ?int $rating,
        public readonly string $addedDate,
        /** @var TrackResponse[] */
        public readonly array $tracks,
        public readonly ?int $spaceId,
        public readonly ?int $positionInSpace,
        public readonly ?string $barcode,
        public readonly ?string $color = null,
    ) {
    }

    public static function fromEntity(Vinyl $vinyl, bool $includeDeezer = false, bool $includeDeezerTrackId = false): self
    {
        // Handle space/barcode/color/listenUrl gracefully (may not exist if migration not run)
        $spaceId = null;
        $positionInSpace = null;
        $barcode = null;
        $color = null;
        $listenUrl = null;

        try {
            $spaceId = $vinyl->getSpace()?->getId();
            $positionInSpace = $vinyl->getPositionInSpace();
            $barcode = $vinyl->getBarcode();
            $color = $vinyl->getColor();
            $listenUrl = $vinyl->getListenUrl();
        } catch (Throwable) {
            // Columns may not exist yet if migration hasn't been run
        }

        return new self(
            id: $vinyl->getId(),
            discogsId: $vinyl->getDiscogsId(),
            title: $vinyl->getTitle(),
            artist: $vinyl->getArtist(),
            year: $vinyl->getYear(),
            label: $vinyl->getLabel(),
            genre: $vinyl->getGenre(),
            coverUrl: $vinyl->getCoverUrl(),
            listenUrl: $listenUrl,
            status: $vinyl->getStatus()->value,
            condition: $vinyl->getCondition()?->value,
            estimatedPrice: $vinyl->getEstimatedPrice(),
            paidPrice: $vinyl->getPaidPrice(),
            notes: $vinyl->getNotes(),
            rating: $vinyl->getRating(),
            addedDate: $vinyl->getAddedDate()->format(DateTimeInterface::ATOM),
            tracks: array_map(
                static fn ($track) => TrackResponse::fromEntity($track, $includeDeezer, $includeDeezerTrackId),
                $vinyl->getTracks()->toArray(),
            ),
            spaceId: $spaceId,
            positionInSpace: $positionInSpace,
            barcode: $barcode,
            color: $color,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function jsonSerialize(): array
    {
        return [
            'id' => $this->id,
            'discogsId' => $this->discogsId,
            'title' => $this->title,
            'artist' => $this->artist,
            'year' => $this->year,
            'label' => $this->label,
            'genre' => $this->genre,
            'coverUrl' => $this->coverUrl,
            'listenUrl' => $this->listenUrl,
            'status' => $this->status,
            'condition' => $this->condition,
            'estimatedPrice' => $this->estimatedPrice,
            'paidPrice' => $this->paidPrice,
            'notes' => $this->notes,
            'rating' => $this->rating,
            'addedDate' => $this->addedDate,
            'tracks' => $this->tracks,
            'spaceId' => $this->spaceId,
            'positionInSpace' => $this->positionInSpace,
            'barcode' => $this->barcode,
            'color' => $this->color,
        ];
    }
}
