<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\MaintenanceType;
use App\Repository\MaintenanceLogRepository;
use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: MaintenanceLogRepository::class)]
#[ORM\Table(name: 'maintenance_log')]
#[ORM\HasLifecycleCallbacks]
class MaintenanceLog
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::INTEGER)]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: Vinyl::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Vinyl $vinyl;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: MaintenanceType::class)]
    private MaintenanceType $type;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $description = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $performedAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $nextDueAt = null;

    #[ORM\Column(type: Types::DECIMAL, precision: 10, scale: 2, nullable: true)]
    private ?string $cost = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $createdAt;

    public function __construct()
    {
        $this->createdAt = new DateTimeImmutable();
        $this->performedAt = new DateTimeImmutable();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getVinyl(): Vinyl
    {
        return $this->vinyl;
    }

    public function setVinyl(Vinyl $vinyl): self
    {
        $this->vinyl = $vinyl;

        return $this;
    }

    public function getType(): MaintenanceType
    {
        return $this->type;
    }

    public function setType(MaintenanceType $type): self
    {
        $this->type = $type;

        return $this;
    }

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function setDescription(?string $description): self
    {
        $this->description = $description;

        return $this;
    }

    public function getPerformedAt(): DateTimeImmutable
    {
        return $this->performedAt;
    }

    public function setPerformedAt(DateTimeImmutable $performedAt): self
    {
        $this->performedAt = $performedAt;

        return $this;
    }

    public function getNextDueAt(): ?DateTimeImmutable
    {
        return $this->nextDueAt;
    }

    public function setNextDueAt(?DateTimeImmutable $nextDueAt): self
    {
        $this->nextDueAt = $nextDueAt;

        return $this;
    }

    public function getCost(): ?float
    {
        return null !== $this->cost ? (float) $this->cost : null;
    }

    public function setCost(?float $cost): self
    {
        $this->cost = null !== $cost ? (string) $cost : null;

        return $this;
    }

    public function getCreatedAt(): DateTimeImmutable
    {
        return $this->createdAt;
    }
}
