<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\RecordStatus;
use App\Enum\VinylCondition;
use App\Repository\VinylRepository;
use DateTimeImmutable;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Validator\Constraints as Assert;

#[ORM\Entity(repositoryClass: VinylRepository::class)]
#[ORM\Table(name: 'vinyl')]
#[ORM\Index(columns: ['user_id', 'status'], name: 'idx_user_status')]
#[ORM\Index(columns: ['user_id', 'artist'], name: 'idx_user_artist')]
#[ORM\Index(columns: ['discogs_id'], name: 'idx_discogs')]
#[ORM\Index(columns: ['catalogue_release_id', 'status', 'user_id'], name: 'idx_catalogue_collection')]
#[ORM\HasLifecycleCallbacks]
class Vinyl
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: User::class, inversedBy: 'vinyls')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?User $user = null;

    #[ORM\Column(nullable: true)]
    private ?int $discogsId = null;

    #[ORM\Column(nullable: true)]
    private ?int $catalogueReleaseId = null;

    #[ORM\Column(length: 50, nullable: true)]
    private ?string $barcode = null;

    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    private string $title;

    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    private string $artist;

    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    #[Assert\Range(min: 1900, max: 2100)]
    private ?int $year = null;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $label = null;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $genre = null;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $coverUrl = null;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $listenUrl = null;

    #[ORM\Column(enumType: RecordStatus::class)]
    private RecordStatus $status = RecordStatus::OWNED;

    #[ORM\Column(name: '`condition`', enumType: VinylCondition::class, nullable: true)]
    private ?VinylCondition $condition = null;

    #[ORM\Column(type: Types::DECIMAL, precision: 10, scale: 2, nullable: true)]
    #[Assert\PositiveOrZero]
    private ?string $estimatedPrice = null;

    #[ORM\Column(type: Types::DECIMAL, precision: 10, scale: 2, nullable: true)]
    #[Assert\PositiveOrZero]
    private ?string $paidPrice = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $notes = null;

    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    #[Assert\Range(min: 1, max: 5)]
    private ?int $rating = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $addedDate;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $updatedAt;

    /** @var Collection<int, Track> */
    #[ORM\OneToMany(targetEntity: Track::class, mappedBy: 'vinyl', cascade: ['persist', 'remove'], orphanRemoval: true)]
    #[ORM\OrderBy(['sortOrder' => 'ASC'])]
    private Collection $tracks;

    #[ORM\ManyToOne(targetEntity: CollectionSpace::class, inversedBy: 'vinyls')]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?CollectionSpace $space = null;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    private ?int $positionInSpace = null;

    #[ORM\Column(length: 50, nullable: true)]
    private ?string $color = null;

    public function __construct()
    {
        $this->tracks = new ArrayCollection();
        $this->addedDate = new DateTimeImmutable();
        $this->createdAt = new DateTimeImmutable();
        $this->updatedAt = new DateTimeImmutable();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getUser(): ?User
    {
        return $this->user;
    }

    public function setUser(?User $user): static
    {
        $this->user = $user;

        return $this;
    }

    public function getDiscogsId(): ?int
    {
        return $this->discogsId;
    }

    public function getCatalogueReleaseId(): ?int
    {
        return $this->catalogueReleaseId;
    }

    public function setCatalogueReleaseId(?int $id): void
    {
        $this->catalogueReleaseId = $id;
    }

    public function setDiscogsId(?int $discogsId): static
    {
        $this->discogsId = $discogsId;

        return $this;
    }

    public function getBarcode(): ?string
    {
        return $this->barcode;
    }

    public function setBarcode(?string $barcode): static
    {
        $this->barcode = $barcode;

        return $this;
    }

    public function getTitle(): string
    {
        return $this->title;
    }

    public function setTitle(string $title): static
    {
        $this->title = $title;

        return $this;
    }

    public function getArtist(): string
    {
        return $this->artist;
    }

    public function setArtist(string $artist): static
    {
        $this->artist = $artist;

        return $this;
    }

    public function getYear(): ?int
    {
        return $this->year;
    }

    public function setYear(?int $year): static
    {
        $this->year = $year;

        return $this;
    }

    public function getLabel(): ?string
    {
        return $this->label;
    }

    public function setLabel(?string $label): static
    {
        $this->label = $label;

        return $this;
    }

    public function getGenre(): ?string
    {
        return $this->genre;
    }

    public function setGenre(?string $genre): static
    {
        $this->genre = $genre;

        return $this;
    }

    public function getCoverUrl(): ?string
    {
        return $this->coverUrl;
    }

    public function setCoverUrl(?string $coverUrl): static
    {
        $this->coverUrl = $coverUrl;

        return $this;
    }

    public function getListenUrl(): ?string
    {
        return $this->listenUrl;
    }

    public function setListenUrl(?string $listenUrl): static
    {
        $this->listenUrl = $listenUrl;

        return $this;
    }

    public function getStatus(): RecordStatus
    {
        return $this->status;
    }

    public function setStatus(RecordStatus $status): static
    {
        $this->status = $status;

        return $this;
    }

    public function getCondition(): ?VinylCondition
    {
        return $this->condition;
    }

    public function setCondition(?VinylCondition $condition): static
    {
        $this->condition = $condition;

        return $this;
    }

    public function getEstimatedPrice(): ?float
    {
        return null !== $this->estimatedPrice ? (float) $this->estimatedPrice : null;
    }

    public function setEstimatedPrice(?float $estimatedPrice): static
    {
        $this->estimatedPrice = null !== $estimatedPrice ? (string) $estimatedPrice : null;

        return $this;
    }

    public function getPaidPrice(): ?float
    {
        return null !== $this->paidPrice ? (float) $this->paidPrice : null;
    }

    public function setPaidPrice(?float $paidPrice): static
    {
        $this->paidPrice = null !== $paidPrice ? (string) $paidPrice : null;

        return $this;
    }

    public function getNotes(): ?string
    {
        return $this->notes;
    }

    public function setNotes(?string $notes): static
    {
        $this->notes = $notes;

        return $this;
    }

    public function getRating(): ?int
    {
        return $this->rating;
    }

    public function setRating(?int $rating): static
    {
        $this->rating = $rating;

        return $this;
    }

    public function getAddedDate(): DateTimeImmutable
    {
        return $this->addedDate;
    }

    public function setAddedDate(DateTimeImmutable $addedDate): static
    {
        $this->addedDate = $addedDate;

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

    #[ORM\PreUpdate]
    public function setUpdatedAtValue(): void
    {
        $this->updatedAt = new DateTimeImmutable();
    }

    /**
     * @return Collection<int, Track>
     */
    public function getTracks(): Collection
    {
        return $this->tracks;
    }

    public function addTrack(Track $track): static
    {
        if (!$this->tracks->contains($track)) {
            $this->tracks->add($track);
            $track->setVinyl($this);
        }

        return $this;
    }

    public function removeTrack(Track $track): static
    {
        if ($this->tracks->removeElement($track)) {
            // set the owning side to null (unless already changed)
            if ($track->getVinyl() === $this) {
                $track->setVinyl(null);
            }
        }

        return $this;
    }

    public function clearTracks(): static
    {
        $this->tracks->clear();

        return $this;
    }

    public function toggleStatus(): static
    {
        $this->status = RecordStatus::OWNED === $this->status
            ? RecordStatus::WISHLIST
            : RecordStatus::OWNED;

        return $this;
    }

    public function isOwned(): bool
    {
        return RecordStatus::OWNED === $this->status;
    }

    public function isWishlist(): bool
    {
        return RecordStatus::WISHLIST === $this->status;
    }

    public function getSpace(): ?CollectionSpace
    {
        return $this->space;
    }

    public function setSpace(?CollectionSpace $space): static
    {
        $this->space = $space;

        return $this;
    }

    public function getPositionInSpace(): ?int
    {
        return $this->positionInSpace;
    }

    public function setPositionInSpace(?int $positionInSpace): static
    {
        $this->positionInSpace = $positionInSpace;

        return $this;
    }

    public function getColor(): ?string
    {
        return $this->color;
    }

    public function setColor(?string $color): static
    {
        $this->color = $color;

        return $this;
    }
}
