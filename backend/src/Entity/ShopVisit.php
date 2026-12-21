<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\ShopVisitRepository;
use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: ShopVisitRepository::class)]
#[ORM\Table(name: 'shop_visit')]
class ShopVisit
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::INTEGER)]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: RecordShop::class, inversedBy: 'visits')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private RecordShop $recordShop;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $visitedAt;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $notes = null;

    #[ORM\Column(type: Types::JSON, nullable: true)]
    private ?array $purchases = null;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    private ?int $rating = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $createdAt;

    public function __construct()
    {
        $this->createdAt = new DateTimeImmutable();
        $this->visitedAt = new DateTimeImmutable();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getRecordShop(): RecordShop
    {
        return $this->recordShop;
    }

    public function setRecordShop(?RecordShop $recordShop): self
    {
        $this->recordShop = $recordShop;

        return $this;
    }

    public function getVisitedAt(): DateTimeImmutable
    {
        return $this->visitedAt;
    }

    public function setVisitedAt(DateTimeImmutable $visitedAt): self
    {
        $this->visitedAt = $visitedAt;

        return $this;
    }

    public function getNotes(): ?string
    {
        return $this->notes;
    }

    public function setNotes(?string $notes): self
    {
        $this->notes = $notes;

        return $this;
    }

    public function getPurchases(): ?array
    {
        return $this->purchases;
    }

    public function setPurchases(?array $purchases): self
    {
        $this->purchases = $purchases;

        return $this;
    }

    public function getRating(): ?int
    {
        return $this->rating;
    }

    public function setRating(?int $rating): self
    {
        $this->rating = $rating;

        return $this;
    }

    public function getCreatedAt(): DateTimeImmutable
    {
        return $this->createdAt;
    }
}
