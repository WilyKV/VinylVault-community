<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\AiUsageLogRepository;
use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: AiUsageLogRepository::class)]
#[ORM\Table(name: 'ai_usage_log')]
#[ORM\Index(columns: ['created_at'], name: 'IDX_AI_USAGE_CREATED')]
#[ORM\HasLifecycleCallbacks]
class AiUsageLog
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column(type: Types::INTEGER)]
    private int $promptTokens;

    #[ORM\Column(type: Types::INTEGER)]
    private int $completionTokens;

    #[ORM\Column(type: Types::INTEGER)]
    private int $totalTokens;

    #[ORM\Column(type: Types::INTEGER)]
    private int $estimatedCostCents;

    #[ORM\Column(length: 50)]
    private string $model;

    #[ORM\Column(type: Types::BOOLEAN)]
    private bool $hasSuggestions = true;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $createdAt;

    #[ORM\PrePersist]
    public function prePersist(): void
    {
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

    public function setUser(User $user): static
    {
        $this->user = $user;

        return $this;
    }

    public function getPromptTokens(): int
    {
        return $this->promptTokens;
    }

    public function setPromptTokens(int $promptTokens): static
    {
        $this->promptTokens = $promptTokens;

        return $this;
    }

    public function getCompletionTokens(): int
    {
        return $this->completionTokens;
    }

    public function setCompletionTokens(int $completionTokens): static
    {
        $this->completionTokens = $completionTokens;

        return $this;
    }

    public function getTotalTokens(): int
    {
        return $this->totalTokens;
    }

    public function setTotalTokens(int $totalTokens): static
    {
        $this->totalTokens = $totalTokens;

        return $this;
    }

    public function getEstimatedCostCents(): int
    {
        return $this->estimatedCostCents;
    }

    public function setEstimatedCostCents(int $estimatedCostCents): static
    {
        $this->estimatedCostCents = $estimatedCostCents;

        return $this;
    }

    public function getModel(): string
    {
        return $this->model;
    }

    public function setModel(string $model): static
    {
        $this->model = $model;

        return $this;
    }

    public function hasSuggestions(): bool
    {
        return $this->hasSuggestions;
    }

    public function setHasSuggestions(bool $hasSuggestions): static
    {
        $this->hasSuggestions = $hasSuggestions;

        return $this;
    }

    public function getCreatedAt(): DateTimeImmutable
    {
        return $this->createdAt;
    }
}
