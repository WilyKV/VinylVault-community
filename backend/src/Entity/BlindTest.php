<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\BlindTestGameMode;
use App\Enum\BlindTestStatus;
use App\Repository\BlindTestRepository;
use DateTimeImmutable;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Validator\Constraints as Assert;

#[ORM\Entity(repositoryClass: BlindTestRepository::class)]
#[ORM\Table(name: 'blind_test')]
class BlindTest
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column(length: 255)]
    private string $name;

    #[ORM\Column(type: 'string', enumType: BlindTestStatus::class)]
    private BlindTestStatus $status = BlindTestStatus::CREATED;

    /**
     * @var array<string> Team names
     */
    #[ORM\Column(type: Types::JSON)]
    #[Assert\All([
        new Assert\NotBlank(),
        new Assert\Type('string'),
        new Assert\Length(max: 100),
    ])]
    private array $teams = [];

    /**
     * @var array<string, int> Team scores (team name => points)
     */
    #[ORM\Column(type: Types::JSON)]
    #[Assert\All([
        new Assert\Type('integer'),
        new Assert\GreaterThanOrEqual(0),
    ])]
    private array $scores = [];

    #[ORM\Column(type: 'string', enumType: BlindTestGameMode::class)]
    private BlindTestGameMode $gameMode = BlindTestGameMode::SHARED;

    #[ORM\Column(nullable: true)]
    private ?int $timerSeconds = null;

    #[ORM\Column(length: 32, unique: true, nullable: true)]
    private ?string $shareToken = null;

    /**
     * @var array<string, array<array{name: string, joinedViaQr: bool}>> Team name => player objects
     */
    #[ORM\Column(type: Types::JSON)]
    #[Assert\Count(max: 50)]
    private array $players = [];

    /**
     * @var array<string, array{maxPlayers?: int|null, locked?: bool}> Team settings
     */
    #[ORM\Column(type: Types::JSON, nullable: true)]
    private array $teamSettings = [];

    /**
     * @var array<string, array<string, array{foundTitle: bool, foundArtist: bool}>> Round => "team::player" => guesses
     */
    #[ORM\Column(type: Types::JSON, nullable: true)]
    private array $playerGuesses = [];

    /**
     * @var array<array{playerName: string, teamName: string, emoji: string, timestamp: int}> Reactions
     */
    #[ORM\Column(type: Types::JSON, nullable: true)]
    private array $reactions = [];

    #[ORM\Column(type: 'boolean', options: ['default' => true])]
    private bool $autoReveal = true;

    #[ORM\Column(type: 'boolean', options: ['default' => true])]
    private bool $autoAdvance = true;

    #[ORM\Column(nullable: true)]
    private ?int $autoAdvanceSeconds = null;

    #[ORM\Column(nullable: true)]
    private ?int $revealDurationSeconds = null;

    #[ORM\Column]
    private int $currentRound = 0;

    /**
     * @var Collection<int, BlindTestRound>
     */
    #[ORM\OneToMany(targetEntity: BlindTestRound::class, mappedBy: 'blindTest', cascade: ['persist', 'remove'], orphanRemoval: true)]
    #[ORM\OrderBy(['roundNumber' => 'ASC'])]
    private Collection $rounds;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $finishedAt = null;

    #[ORM\Column(type: 'boolean', options: ['default' => false])]
    private bool $isPaused = false;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $pausedAt = null;

    public function __construct()
    {
        $this->rounds = new ArrayCollection();
        $this->createdAt = new DateTimeImmutable();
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

    public function getName(): string
    {
        return $this->name;
    }

    public function setName(string $name): self
    {
        $this->name = $name;

        return $this;
    }

    public function getStatus(): BlindTestStatus
    {
        return $this->status;
    }

    public function setStatus(BlindTestStatus $status): self
    {
        $this->status = $status;

        return $this;
    }

    /**
     * @return array<string>
     */
    public function getTeams(): array
    {
        return $this->teams;
    }

    /**
     * @param array<string> $teams
     */
    public function setTeams(array $teams): self
    {
        $this->teams = $teams;
        // Initialize scores for all teams
        $this->scores = array_fill_keys($teams, 0);

        return $this;
    }

    /**
     * @return array<string, int>
     */
    public function getScores(): array
    {
        return $this->scores;
    }

    /**
     * @param array<string, int> $scores
     */
    public function setScores(array $scores): self
    {
        $this->scores = $scores;

        return $this;
    }

    public function incrementScore(string $teamName, int $points = 1): self
    {
        if (isset($this->scores[$teamName])) {
            $this->scores[$teamName] += $points;
        }

        return $this;
    }

    public function getGameMode(): BlindTestGameMode
    {
        return $this->gameMode;
    }

    public function setGameMode(BlindTestGameMode $gameMode): self
    {
        $this->gameMode = $gameMode;

        return $this;
    }

    public function getTimerSeconds(): ?int
    {
        return $this->timerSeconds;
    }

    public function setTimerSeconds(?int $timerSeconds): self
    {
        $this->timerSeconds = $timerSeconds;

        return $this;
    }

    public function getShareToken(): ?string
    {
        return $this->shareToken;
    }

    public function setShareToken(?string $shareToken): self
    {
        $this->shareToken = $shareToken;

        return $this;
    }

    /**
     * @return array<string, array<array{name: string, joinedViaQr: bool}>>
     */
    public function getPlayers(): array
    {
        if (!isset($this->players)) {
            return [];
        }

        return $this->players;
    }

    /**
     * @param array<string, array<array{name: string, joinedViaQr: bool}>> $players
     */
    public function setPlayers(array $players): self
    {
        $this->players = $players;

        return $this;
    }

    public function getTeamSettings(): array
    {
        return $this->teamSettings ?? [];
    }

    public function setTeamSettings(array $teamSettings): self
    {
        $this->teamSettings = $teamSettings;

        return $this;
    }

    /**
     * @return array{maxPlayers?: int|null, locked?: bool}
     */
    public function getTeamSetting(string $teamName): array
    {
        return $this->getTeamSettings()[$teamName] ?? [];
    }

    public function isTeamLocked(string $teamName): bool
    {
        return (bool) ($this->getTeamSetting($teamName)['locked'] ?? false);
    }

    public function getTeamMaxPlayers(string $teamName): ?int
    {
        return $this->getTeamSetting($teamName)['maxPlayers'] ?? null;
    }

    public function getPlayerGuesses(): array
    {
        return $this->playerGuesses ?? [];
    }

    public function setPlayerGuesses(array $playerGuesses): self
    {
        $this->playerGuesses = $playerGuesses;

        return $this;
    }

    public function getReactions(): array
    {
        return $this->reactions ?? [];
    }

    public function setReactions(array $reactions): self
    {
        $this->reactions = $reactions;

        return $this;
    }

    public function getAutoReveal(): bool
    {
        return $this->autoReveal;
    }

    public function setAutoReveal(bool $autoReveal): self
    {
        $this->autoReveal = $autoReveal;

        return $this;
    }

    public function getAutoAdvance(): bool
    {
        return $this->autoAdvance;
    }

    public function setAutoAdvance(bool $autoAdvance): self
    {
        $this->autoAdvance = $autoAdvance;

        return $this;
    }

    public function getAutoAdvanceSeconds(): ?int
    {
        return $this->autoAdvanceSeconds;
    }

    public function setAutoAdvanceSeconds(?int $autoAdvanceSeconds): self
    {
        $this->autoAdvanceSeconds = $autoAdvanceSeconds;

        return $this;
    }

    public function getRevealDurationSeconds(): ?int
    {
        return $this->revealDurationSeconds;
    }

    public function setRevealDurationSeconds(?int $revealDurationSeconds): self
    {
        $this->revealDurationSeconds = $revealDurationSeconds;

        return $this;
    }

    public function addTeam(string $teamName): self
    {
        if (!\in_array($teamName, $this->teams, true)) {
            $this->teams[] = $teamName;
            $this->scores[$teamName] = 0;
        }

        return $this;
    }

    public function getCurrentRound(): int
    {
        return $this->currentRound;
    }

    public function setCurrentRound(int $currentRound): self
    {
        $this->currentRound = $currentRound;

        return $this;
    }

    public function nextRound(): self
    {
        ++$this->currentRound;

        return $this;
    }

    /**
     * @return Collection<int, BlindTestRound>
     */
    public function getRounds(): Collection
    {
        return $this->rounds;
    }

    public function addRound(BlindTestRound $round): self
    {
        if (!$this->rounds->contains($round)) {
            $this->rounds->add($round);
            $round->setBlindTest($this);
        }

        return $this;
    }

    public function removeRound(BlindTestRound $round): self
    {
        if ($this->rounds->removeElement($round)) {
            if ($round->getBlindTest() === $this) {
                $round->setBlindTest(null);
            }
        }

        return $this;
    }

    public function getCreatedAt(): DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getFinishedAt(): ?DateTimeImmutable
    {
        return $this->finishedAt;
    }

    public function setFinishedAt(?DateTimeImmutable $finishedAt): self
    {
        $this->finishedAt = $finishedAt;

        return $this;
    }

    public function isPaused(): bool
    {
        return $this->isPaused;
    }

    public function setIsPaused(bool $isPaused): self
    {
        $this->isPaused = $isPaused;

        return $this;
    }

    public function getPausedAt(): ?DateTimeImmutable
    {
        return $this->pausedAt;
    }

    public function setPausedAt(?DateTimeImmutable $pausedAt): self
    {
        $this->pausedAt = $pausedAt;

        return $this;
    }

    public function pause(): self
    {
        $this->isPaused = true;
        $this->pausedAt = new DateTimeImmutable();

        return $this;
    }

    public function resume(): self
    {
        $this->isPaused = false;
        $this->pausedAt = null;

        return $this;
    }

    public function finish(): self
    {
        $this->status = BlindTestStatus::FINISHED;
        $this->finishedAt = new DateTimeImmutable();

        return $this;
    }

    public function getTotalRounds(): int
    {
        return $this->rounds->count();
    }

    public function isFinished(): bool
    {
        return BlindTestStatus::FINISHED === $this->status;
    }
}
