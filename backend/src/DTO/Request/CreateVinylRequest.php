<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class CreateVinylRequest
{
    public function __construct(
        #[Assert\NotBlank(message: 'Title is required')]
        #[Assert\Length(max: 255, maxMessage: 'Title cannot exceed 255 characters')]
        public readonly string $title,

        #[Assert\NotBlank(message: 'Artist is required')]
        #[Assert\Length(max: 255, maxMessage: 'Artist cannot exceed 255 characters')]
        public readonly string $artist,

        #[Assert\Range(min: 1900, max: 2100, notInRangeMessage: 'Year must be between 1900 and 2100')]
        public readonly ?int $year = null,

        #[Assert\Length(max: 255)]
        public readonly ?string $label = null,

        #[Assert\Length(max: 255)]
        public readonly ?string $genre = null,

        public readonly ?string $coverUrl = null,

        #[Assert\Length(max: 2048, maxMessage: 'Listen URL cannot exceed 2048 characters')]
        public readonly ?string $listenUrl = null,

        #[Assert\Choice(choices: ['OWNED', 'WISHLIST'], message: 'Status must be OWNED or WISHLIST')]
        public readonly string $status = 'OWNED',

        #[Assert\Choice(choices: ['MINT', 'NEAR_MINT', 'VERY_GOOD_PLUS', 'VERY_GOOD', 'GOOD', 'POOR'], message: 'Invalid condition value')]
        public readonly ?string $condition = null,

        #[Assert\PositiveOrZero(message: 'Estimated price must be positive or zero')]
        public readonly ?float $estimatedPrice = null,

        #[Assert\PositiveOrZero(message: 'Paid price must be positive or zero')]
        public readonly ?float $paidPrice = null,

        public readonly ?string $notes = null,

        #[Assert\Range(min: 1, max: 5, notInRangeMessage: 'Rating must be between 1 and 5')]
        public readonly ?int $rating = null,

        public readonly ?int $discogsId = null,

        #[Assert\Length(max: 50, maxMessage: 'Barcode cannot exceed 50 characters')]
        public readonly ?string $barcode = null,

        #[Assert\Length(max: 50, maxMessage: 'Color cannot exceed 50 characters')]
        public readonly ?string $color = null,

        /** @var array<array{position: string, title: string, duration?: string}> */
        #[Assert\Valid]
        public readonly array $tracks = [],

        #[Assert\Positive]
        public readonly ?int $catalogueReleaseId = null,
    ) {
    }
}
