<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class CreateRecordShopRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Length(max: 255)]
        public string $name,

        #[Assert\Length(max: 500)]
        public ?string $address = null,

        #[Assert\Length(max: 255)]
        public ?string $city = null,

        #[Assert\Length(max: 100)]
        public ?string $country = null,

        #[Assert\Range(min: -90, max: 90)]
        public ?float $latitude = null,

        #[Assert\Range(min: -180, max: 180)]
        public ?float $longitude = null,

        #[Assert\Length(max: 5000)]
        public ?string $description = null,

        #[Assert\Range(min: 1, max: 5)]
        public ?int $rating = null,

        public ?array $specialties = null,

        #[Assert\Url]
        #[Assert\Length(max: 500)]
        public ?string $website = null,

        #[Assert\Length(max: 50)]
        public ?string $phone = null,

        public ?bool $isFavorite = null,
    ) {
    }
}
