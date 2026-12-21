<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\TrackRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Validator\Constraints as Assert;

#[ORM\Entity(repositoryClass: TrackRepository::class)]
#[ORM\Table(name: 'track')]
#[ORM\Index(columns: ['vinyl_id'], name: 'idx_vinyl')]
class Track
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: Vinyl::class, inversedBy: 'tracks')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?Vinyl $vinyl = null;

    #[ORM\Column(length: 20)]
    #[Assert\NotBlank]
    private string $position;

    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    private string $title;

    #[ORM\Column(length: 20, nullable: true)]
    private ?string $duration = null;

    #[ORM\Column(type: 'smallint', options: ['default' => 0])]
    private int $sortOrder = 0;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $deezerPreviewUrl = null;

    #[ORM\Column(type: 'bigint', nullable: true)]
    private ?int $deezerTrackId = null;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getVinyl(): ?Vinyl
    {
        return $this->vinyl;
    }

    public function setVinyl(?Vinyl $vinyl): static
    {
        $this->vinyl = $vinyl;

        return $this;
    }

    public function getPosition(): string
    {
        return $this->position;
    }

    public function setPosition(string $position): static
    {
        $this->position = $position;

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

    public function getDuration(): ?string
    {
        return $this->duration;
    }

    public function setDuration(?string $duration): static
    {
        $this->duration = $duration;

        return $this;
    }

    public function getSortOrder(): int
    {
        return $this->sortOrder;
    }

    public function setSortOrder(int $sortOrder): static
    {
        $this->sortOrder = $sortOrder;

        return $this;
    }

    public function getDeezerPreviewUrl(): ?string
    {
        return $this->deezerPreviewUrl;
    }

    public function setDeezerPreviewUrl(?string $deezerPreviewUrl): static
    {
        $this->deezerPreviewUrl = $deezerPreviewUrl;

        return $this;
    }

    public function getDeezerTrackId(): ?int
    {
        return $this->deezerTrackId;
    }

    public function setDeezerTrackId(?int $deezerTrackId): static
    {
        $this->deezerTrackId = $deezerTrackId;

        return $this;
    }
}
