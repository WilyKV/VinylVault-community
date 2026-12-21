<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\VotePollVinylRepository;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: VotePollVinylRepository::class)]
#[ORM\Table(name: 'vote_poll_vinyl')]
class VotePollVinyl
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: VotePoll::class, inversedBy: 'pollVinyls')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?VotePoll $poll = null;

    #[ORM\ManyToOne(targetEntity: Vinyl::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Vinyl $vinyl;

    #[ORM\Column]
    private int $sortOrder = 0;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getPoll(): ?VotePoll
    {
        return $this->poll;
    }

    public function setPoll(?VotePoll $poll): self
    {
        $this->poll = $poll;

        return $this;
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

    public function getSortOrder(): int
    {
        return $this->sortOrder;
    }

    public function setSortOrder(int $sortOrder): self
    {
        $this->sortOrder = $sortOrder;

        return $this;
    }
}
