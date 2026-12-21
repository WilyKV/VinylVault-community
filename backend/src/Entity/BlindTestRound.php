<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\BlindTestRoundRepository;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: BlindTestRoundRepository::class)]
#[ORM\Table(name: 'blind_test_round')]
class BlindTestRound
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: BlindTest::class, inversedBy: 'rounds')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?BlindTest $blindTest = null;

    #[ORM\ManyToOne(targetEntity: Vinyl::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'CASCADE')]
    private ?Vinyl $vinyl = null;

    #[ORM\Column]
    private int $roundNumber;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $externalTitle = null;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $externalArtist = null;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $externalCoverUrl = null;

    #[ORM\Column(length: 2048)]
    private string $audioUrl;

    #[ORM\Column]
    private bool $isRevealed = false;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getBlindTest(): ?BlindTest
    {
        return $this->blindTest;
    }

    public function setBlindTest(?BlindTest $blindTest): self
    {
        $this->blindTest = $blindTest;

        return $this;
    }

    public function getVinyl(): ?Vinyl
    {
        return $this->vinyl;
    }

    public function setVinyl(?Vinyl $vinyl): self
    {
        $this->vinyl = $vinyl;

        return $this;
    }

    public function getExternalTitle(): ?string
    {
        return $this->externalTitle;
    }

    public function setExternalTitle(?string $externalTitle): self
    {
        $this->externalTitle = $externalTitle;

        return $this;
    }

    public function getExternalArtist(): ?string
    {
        return $this->externalArtist;
    }

    public function setExternalArtist(?string $externalArtist): self
    {
        $this->externalArtist = $externalArtist;

        return $this;
    }

    public function getExternalCoverUrl(): ?string
    {
        return $this->externalCoverUrl;
    }

    public function setExternalCoverUrl(?string $externalCoverUrl): self
    {
        $this->externalCoverUrl = $externalCoverUrl;

        return $this;
    }

    public function getRoundNumber(): int
    {
        return $this->roundNumber;
    }

    public function setRoundNumber(int $roundNumber): self
    {
        $this->roundNumber = $roundNumber;

        return $this;
    }

    public function getAudioUrl(): string
    {
        return $this->audioUrl;
    }

    public function setAudioUrl(string $audioUrl): self
    {
        $this->audioUrl = $audioUrl;

        return $this;
    }

    public function isRevealed(): bool
    {
        return $this->isRevealed;
    }

    public function setIsRevealed(bool $isRevealed): self
    {
        $this->isRevealed = $isRevealed;

        return $this;
    }

    public function reveal(): self
    {
        $this->isRevealed = true;

        return $this;
    }
}
