<?php

declare(strict_types=1);

namespace App\RegistryEntity;

use App\Repository\Registry\VinylRecordRepository;
use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: VinylRecordRepository::class)]
#[ORM\Table(name: 'vinyl_record')]
#[ORM\Index(name: 'idx_barcode', columns: ['barcode'])]
#[ORM\UniqueConstraint(name: 'uniq_discogs_id', columns: ['discogs_id'])]
#[ORM\HasLifecycleCallbacks]
class VinylRecord
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::INTEGER)]
    private ?int $id = null;

    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    private ?string $barcode = null;

    #[ORM\Column(name: 'discogs_id', type: Types::INTEGER, nullable: true)]
    private ?int $discogsId = null;

    #[ORM\Column(type: Types::STRING, length: 500)]
    private string $title;

    #[ORM\Column(type: Types::STRING, length: 500)]
    private string $artist;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    private ?int $year = null;

    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    private ?string $label = null;

    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    private ?string $genre = null;

    #[ORM\Column(type: Types::STRING, length: 100, nullable: true)]
    private ?string $country = null;

    #[ORM\Column(type: Types::STRING, length: 100, nullable: true)]
    private ?string $format = null;

    #[ORM\Column(name: 'cover_url', type: Types::TEXT, nullable: true)]
    private ?string $coverUrl = null;

    #[ORM\Column(type: Types::JSON, nullable: true)]
    private ?array $metadata = null;

    #[ORM\Column(name: 'scan_count', type: Types::INTEGER, options: ['default' => 1])]
    private int $scanCount = 1;

    #[ORM\Column(name: 'last_scanned_at', type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $lastScannedAt;

    #[ORM\Column(name: 'created_at', type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $createdAt;

    #[ORM\Column(name: 'updated_at', type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $updatedAt;

    public function __construct()
    {
        $this->createdAt = new DateTimeImmutable();
        $this->updatedAt = new DateTimeImmutable();
        $this->lastScannedAt = new DateTimeImmutable();
    }

    #[ORM\PreUpdate]
    public function onPreUpdate(): void
    {
        $this->updatedAt = new DateTimeImmutable();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getBarcode(): ?string
    {
        return $this->barcode;
    }

    public function setBarcode(?string $barcode): self
    {
        $this->barcode = $barcode;

        return $this;
    }

    public function getDiscogsId(): ?int
    {
        return $this->discogsId;
    }

    public function setDiscogsId(?int $discogsId): self
    {
        $this->discogsId = $discogsId;

        return $this;
    }

    public function getTitle(): string
    {
        return $this->title;
    }

    public function setTitle(string $title): self
    {
        $this->title = $title;

        return $this;
    }

    public function getArtist(): string
    {
        return $this->artist;
    }

    public function setArtist(string $artist): self
    {
        $this->artist = $artist;

        return $this;
    }

    public function getYear(): ?int
    {
        return $this->year;
    }

    public function setYear(?int $year): self
    {
        $this->year = $year;

        return $this;
    }

    public function getLabel(): ?string
    {
        return $this->label;
    }

    public function setLabel(?string $label): self
    {
        $this->label = $label;

        return $this;
    }

    public function getGenre(): ?string
    {
        return $this->genre;
    }

    public function setGenre(?string $genre): self
    {
        $this->genre = $genre;

        return $this;
    }

    public function getCountry(): ?string
    {
        return $this->country;
    }

    public function setCountry(?string $country): self
    {
        $this->country = $country;

        return $this;
    }

    public function getFormat(): ?string
    {
        return $this->format;
    }

    public function setFormat(?string $format): self
    {
        $this->format = $format;

        return $this;
    }

    public function getCoverUrl(): ?string
    {
        return $this->coverUrl;
    }

    public function setCoverUrl(?string $coverUrl): self
    {
        $this->coverUrl = $coverUrl;

        return $this;
    }

    public function getMetadata(): ?array
    {
        return $this->metadata;
    }

    public function setMetadata(?array $metadata): self
    {
        $this->metadata = $metadata;

        return $this;
    }

    public function getScanCount(): int
    {
        return $this->scanCount;
    }

    public function setScanCount(int $scanCount): self
    {
        $this->scanCount = $scanCount;

        return $this;
    }

    public function incrementScanCount(): self
    {
        ++$this->scanCount;
        $this->lastScannedAt = new DateTimeImmutable();

        return $this;
    }

    public function getLastScannedAt(): DateTimeImmutable
    {
        return $this->lastScannedAt;
    }

    public function setLastScannedAt(DateTimeImmutable $lastScannedAt): self
    {
        $this->lastScannedAt = $lastScannedAt;

        return $this;
    }

    public function getCreatedAt(): DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getUpdatedAt(): DateTimeImmutable
    {
        return $this->updatedAt;
    }
}
