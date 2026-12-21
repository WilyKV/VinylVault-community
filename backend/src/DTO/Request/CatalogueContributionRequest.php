<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class CatalogueContributionRequest
{
    public function __construct(
        #[Assert\NotBlank(normalizer: 'trim')]
        #[Assert\Length(max: 255)]
        public string $artist,
        #[Assert\NotBlank(normalizer: 'trim')]
        #[Assert\Length(max: 255)]
        public string $title,
        #[Assert\Regex('/^\d{8,14}$/D', message: 'Le code-barres doit contenir 8 à 14 chiffres.')]
        public ?string $barcode = null,
        #[Assert\Range(min: 1900, max: 2100)]
        public ?int $year = null,
        #[Assert\Length(max: 255)]
        public ?string $label = null,
        #[Assert\Length(max: 100)]
        public ?string $catalogueNumber = null,
        #[Assert\Positive]
        public ?int $targetId = null,
        #[Assert\Positive]
        public ?int $targetRevision = null,
        #[Assert\IsTrue(message: 'Confirme la provenance des informations proposées.')]
        public bool $original = false,
        #[Assert\Positive]
        #[Assert\LessThanOrEqual(2147483647)]
        public ?int $shopPriceCents = null,
        #[Assert\Length(max: 120)]
        public ?string $shopName = null,
        #[Assert\Length(max: 100)]
        public ?string $editionCountry = null,
        #[Assert\Choice([7, 10, 12])]
        public ?int $recordSize = null,
        public bool $noVisibleBarcode = false,
        #[Assert\Length(max: 80)]
        public ?string $genre = null,
        public bool $clearGenre = false,
    ) {
    }

    /**
     * @return array{artist: string, title: string, barcode: ?string, year: ?int, label: ?string, catalogue_number: ?string, edition_country: ?string, record_size: ?int, no_visible_barcode?: bool, genre?: ?string}
     */
    public function metadata(): array
    {
        $genre = trim($this->genre ?? '');

        return [
            'artist' => trim($this->artist),
            'title' => trim($this->title),
            'barcode' => $this->barcode,
            ...($this->noVisibleBarcode ? ['no_visible_barcode' => true] : []),
            'year' => $this->year,
            'label' => $this->label && '' !== trim($this->label) ? trim($this->label) : null,
            'catalogue_number' => $this->catalogueNumber && '' !== trim($this->catalogueNumber) ? trim($this->catalogueNumber) : null,
            'edition_country' => $this->editionCountry && '' !== trim($this->editionCountry) ? trim($this->editionCountry) : null,
            'record_size' => $this->recordSize,
            ...($this->clearGenre ? ['genre' => null] : ('' !== $genre ? ['genre' => $genre] : [])),
        ];
    }
}
