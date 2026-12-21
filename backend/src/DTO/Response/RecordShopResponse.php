<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\RecordShop;

final readonly class RecordShopResponse
{
    public function __construct(
        public int $id,
        public string $name,
        public ?string $address,
        public ?string $city,
        public ?string $country,
        public ?float $latitude,
        public ?float $longitude,
        public ?string $description,
        public ?int $rating,
        public ?array $specialties,
        public ?string $website,
        public ?string $phone,
        public ?string $lastVisitedAt,
        public bool $isFavorite,
        public int $visitsCount,
        public string $createdAt,
        public string $updatedAt,
    ) {
    }

    public static function fromEntity(RecordShop $shop): self
    {
        return new self(
            id: $shop->getId(),
            name: $shop->getName(),
            address: $shop->getAddress(),
            city: $shop->getCity(),
            country: $shop->getCountry(),
            latitude: $shop->getLatitude(),
            longitude: $shop->getLongitude(),
            description: $shop->getDescription(),
            rating: $shop->getRating(),
            specialties: $shop->getSpecialties(),
            website: $shop->getWebsite(),
            phone: $shop->getPhone(),
            lastVisitedAt: $shop->getLastVisitedAt()?->format('c'),
            isFavorite: $shop->isFavorite(),
            visitsCount: $shop->getVisits()->count(),
            createdAt: $shop->getCreatedAt()->format('c'),
            updatedAt: $shop->getUpdatedAt()->format('c'),
        );
    }
}
