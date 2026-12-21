<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\ShareLinkType;
use App\Enum\ShareScope;
use App\Repository\ShareLinkRepository;
use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Validator\Constraints as Assert;

#[ORM\Entity(repositoryClass: ShareLinkRepository::class)]
#[ORM\Table(name: 'share_link')]
#[ORM\Index(columns: ['token'], name: 'idx_token')]
#[ORM\Index(columns: ['user_id', 'is_active'], name: 'idx_user_active')]
#[ORM\HasLifecycleCallbacks]
class ShareLink
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: User::class, inversedBy: 'shareLinks')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?User $user = null;

    #[ORM\Column(length: 64, unique: true)]
    #[Assert\NotBlank]
    private string $token;

    #[ORM\Column(enumType: ShareLinkType::class)]
    private ShareLinkType $type = ShareLinkType::TEMPORARY;

    #[ORM\Column(enumType: ShareScope::class)]
    private ShareScope $scope = ShareScope::ALL;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $expiresAt = null;

    #[ORM\Column]
    private bool $isActive = true;

    #[ORM\Column(options: ['default' => 0])]
    private int $viewCount = 0;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::JSON, nullable: true)]
    private ?array $showcaseConfig = null;

    public function __construct()
    {
        $this->token = bin2hex(random_bytes(32));
        $this->createdAt = new DateTimeImmutable();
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

    public function getToken(): string
    {
        return $this->token;
    }

    public function setToken(string $token): static
    {
        $this->token = $token;

        return $this;
    }

    public function getType(): ShareLinkType
    {
        return $this->type;
    }

    public function setType(ShareLinkType $type): static
    {
        $this->type = $type;

        return $this;
    }

    public function getScope(): ShareScope
    {
        return $this->scope;
    }

    public function setScope(ShareScope $scope): static
    {
        $this->scope = $scope;

        return $this;
    }

    public function getExpiresAt(): ?DateTimeImmutable
    {
        return $this->expiresAt;
    }

    public function setExpiresAt(?DateTimeImmutable $expiresAt): static
    {
        $this->expiresAt = $expiresAt;

        return $this;
    }

    public function isActive(): bool
    {
        return $this->isActive;
    }

    public function setIsActive(bool $isActive): static
    {
        $this->isActive = $isActive;

        return $this;
    }

    public function getViewCount(): int
    {
        return $this->viewCount;
    }

    public function incrementViewCount(): static
    {
        ++$this->viewCount;

        return $this;
    }

    public function getCreatedAt(): DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function isExpired(): bool
    {
        if (ShareLinkType::PERMANENT === $this->type) {
            return false;
        }

        if (null === $this->expiresAt) {
            return false;
        }

        return $this->expiresAt < new DateTimeImmutable();
    }

    public function isValid(): bool
    {
        return $this->isActive && !$this->isExpired();
    }

    public function deactivate(): static
    {
        $this->isActive = false;

        return $this;
    }

    public function regenerateToken(): static
    {
        $this->token = bin2hex(random_bytes(32));

        return $this;
    }

    public function getShowcaseConfig(): ?array
    {
        return $this->showcaseConfig;
    }

    public function setShowcaseConfig(?array $showcaseConfig): static
    {
        $this->showcaseConfig = $showcaseConfig;

        return $this;
    }
}
