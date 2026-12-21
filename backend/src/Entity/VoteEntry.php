<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\VoteEntryRepository;
use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: VoteEntryRepository::class)]
#[ORM\Table(name: 'vote_entry')]
#[ORM\UniqueConstraint(name: 'unique_vote_per_poll', columns: ['poll_id', 'voter_hash'])]
class VoteEntry
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: VotePoll::class, inversedBy: 'votes')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private VotePoll $poll;

    #[ORM\ManyToOne(targetEntity: Vinyl::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Vinyl $vinyl;

    #[ORM\Column(length: 64)]
    private string $voterHash;

    #[ORM\Column(length: 45, nullable: true)]
    private ?string $ipAddress = null;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $userAgent = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $votedAt;

    public function __construct()
    {
        $this->votedAt = new DateTimeImmutable();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getPoll(): VotePoll
    {
        return $this->poll;
    }

    public function setPoll(VotePoll $poll): self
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

    public function getVoterHash(): string
    {
        return $this->voterHash;
    }

    public function setVoterHash(string $voterHash): self
    {
        $this->voterHash = $voterHash;

        return $this;
    }

    public function getIpAddress(): ?string
    {
        return $this->ipAddress;
    }

    public function setIpAddress(?string $ipAddress): self
    {
        $this->ipAddress = $ipAddress;

        return $this;
    }

    public function getUserAgent(): ?string
    {
        return $this->userAgent;
    }

    public function setUserAgent(?string $userAgent): self
    {
        $this->userAgent = $userAgent;

        return $this;
    }

    public function getVotedAt(): DateTimeImmutable
    {
        return $this->votedAt;
    }
}
