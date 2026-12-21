<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\VotePollStatus;
use App\Repository\VotePollRepository;
use DateTimeImmutable;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: VotePollRepository::class)]
#[ORM\Table(name: 'vote_poll')]
class VotePoll
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column(length: 32, unique: true)]
    private string $token;

    #[ORM\Column(length: 255)]
    private string $title;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $description = null;

    #[ORM\Column(type: 'string', enumType: VotePollStatus::class)]
    private VotePollStatus $status = VotePollStatus::ACTIVE;

    /**
     * @var Collection<int, VotePollVinyl>
     */
    #[ORM\OneToMany(targetEntity: VotePollVinyl::class, mappedBy: 'poll', cascade: ['persist', 'remove'], orphanRemoval: true)]
    #[ORM\OrderBy(['sortOrder' => 'ASC'])]
    private Collection $pollVinyls;

    /**
     * @var Collection<int, VoteEntry>
     */
    #[ORM\OneToMany(targetEntity: VoteEntry::class, mappedBy: 'poll', cascade: ['remove'], orphanRemoval: true)]
    private Collection $votes;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $closedAt = null;

    public function __construct()
    {
        $this->pollVinyls = new ArrayCollection();
        $this->votes = new ArrayCollection();
        $this->createdAt = new DateTimeImmutable();
        $this->token = bin2hex(random_bytes(16));
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function setUser(User $user): self
    {
        $this->user = $user;

        return $this;
    }

    public function getToken(): string
    {
        return $this->token;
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

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function setDescription(?string $description): self
    {
        $this->description = $description;

        return $this;
    }

    public function getStatus(): VotePollStatus
    {
        return $this->status;
    }

    public function setStatus(VotePollStatus $status): self
    {
        $this->status = $status;

        return $this;
    }

    /**
     * @return Collection<int, VotePollVinyl>
     */
    public function getPollVinyls(): Collection
    {
        return $this->pollVinyls;
    }

    public function addPollVinyl(VotePollVinyl $pollVinyl): self
    {
        if (!$this->pollVinyls->contains($pollVinyl)) {
            $this->pollVinyls->add($pollVinyl);
            $pollVinyl->setPoll($this);
        }

        return $this;
    }

    /**
     * @return Collection<int, VoteEntry>
     */
    public function getVotes(): Collection
    {
        return $this->votes;
    }

    public function getCreatedAt(): DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getClosedAt(): ?DateTimeImmutable
    {
        return $this->closedAt;
    }

    public function close(): self
    {
        $this->status = VotePollStatus::CLOSED;
        $this->closedAt = new DateTimeImmutable();

        return $this;
    }

    public function isActive(): bool
    {
        return VotePollStatus::ACTIVE === $this->status;
    }

    public function getTotalVotes(): int
    {
        return $this->votes->count();
    }
}
