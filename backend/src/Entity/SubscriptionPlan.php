<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\SubscriptionPlanRepository;
use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Validator\Constraints as Assert;

#[ORM\Entity(repositoryClass: SubscriptionPlanRepository::class)]
#[ORM\Table(name: 'subscription_plan')]
#[ORM\HasLifecycleCallbacks]
class SubscriptionPlan
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\Column(length: 50, unique: true)]
    #[Assert\NotBlank]
    private string $slug;

    #[ORM\Column(length: 100)]
    #[Assert\NotBlank]
    private string $name;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $description = null;

    #[ORM\Column(type: Types::INTEGER)]
    private int $collectionLimit = 5;

    #[ORM\Column(type: Types::INTEGER)]
    private int $wishlistLimit = 5;

    #[ORM\Column(type: Types::INTEGER)]
    private int $shareLinkLimit = 0;

    #[ORM\Column(type: Types::JSON)]
    private array $features = [];

    #[ORM\Column(length: 100, nullable: true)]
    private ?string $stripePriceId = null;

    #[ORM\Column(type: Types::BOOLEAN)]
    private bool $isPublic = true;

    #[ORM\Column(type: Types::BOOLEAN)]
    private bool $isActive = true;

    #[ORM\Column(type: Types::DECIMAL, precision: 10, scale: 2, nullable: true)]
    private ?string $price = null;

    #[ORM\Column(type: Types::INTEGER)]
    private int $sortOrder = 0;

    #[ORM\Column(length: 7, nullable: true)]
    private ?string $color = null;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    private ?int $diggerNotebookLimit = null;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    private ?int $blindTestWeeklyLimit = null;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    private ?int $votePollWeeklyLimit = null;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    private ?int $aiMonthlyBudgetCents = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $createdAt;

    public function __construct()
    {
        $this->createdAt = new DateTimeImmutable();
    }

    #[ORM\PrePersist]
    public function prePersist(): void
    {
        $this->createdAt = new DateTimeImmutable();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getSlug(): string
    {
        return $this->slug;
    }

    public function setSlug(string $slug): static
    {
        $this->slug = $slug;

        return $this;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function setName(string $name): static
    {
        $this->name = $name;

        return $this;
    }

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function setDescription(?string $description): static
    {
        $this->description = $description;

        return $this;
    }

    public function getCollectionLimit(): int
    {
        return $this->collectionLimit;
    }

    public function setCollectionLimit(int $collectionLimit): static
    {
        $this->collectionLimit = $collectionLimit;

        return $this;
    }

    public function getWishlistLimit(): int
    {
        return $this->wishlistLimit;
    }

    public function setWishlistLimit(int $wishlistLimit): static
    {
        $this->wishlistLimit = $wishlistLimit;

        return $this;
    }

    public function getShareLinkLimit(): int
    {
        return $this->shareLinkLimit;
    }

    public function setShareLinkLimit(int $shareLinkLimit): static
    {
        $this->shareLinkLimit = $shareLinkLimit;

        return $this;
    }

    public function getFeatures(): array
    {
        return $this->features;
    }

    public function setFeatures(array $features): static
    {
        $this->features = $features;

        return $this;
    }

    public function getStripePriceId(): ?string
    {
        return $this->stripePriceId;
    }

    public function setStripePriceId(?string $stripePriceId): static
    {
        $this->stripePriceId = $stripePriceId;

        return $this;
    }

    public function isPublic(): bool
    {
        return $this->isPublic;
    }

    public function setIsPublic(bool $isPublic): static
    {
        $this->isPublic = $isPublic;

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

    public function getPrice(): ?string
    {
        return $this->price;
    }

    public function setPrice(?string $price): static
    {
        $this->price = $price;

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

    public function getColor(): ?string
    {
        return $this->color;
    }

    public function setColor(?string $color): static
    {
        $this->color = $color;

        return $this;
    }

    public function getDiggerNotebookLimit(): ?int
    {
        return $this->diggerNotebookLimit;
    }

    public function setDiggerNotebookLimit(?int $diggerNotebookLimit): static
    {
        $this->diggerNotebookLimit = $diggerNotebookLimit;

        return $this;
    }

    public function getBlindTestWeeklyLimit(): ?int
    {
        return $this->blindTestWeeklyLimit;
    }

    public function setBlindTestWeeklyLimit(?int $blindTestWeeklyLimit): static
    {
        $this->blindTestWeeklyLimit = $blindTestWeeklyLimit;

        return $this;
    }

    public function getVotePollWeeklyLimit(): ?int
    {
        return $this->votePollWeeklyLimit;
    }

    public function setVotePollWeeklyLimit(?int $votePollWeeklyLimit): static
    {
        $this->votePollWeeklyLimit = $votePollWeeklyLimit;

        return $this;
    }

    public function getAiMonthlyBudgetCents(): ?int
    {
        return $this->aiMonthlyBudgetCents;
    }

    public function setAiMonthlyBudgetCents(?int $aiMonthlyBudgetCents): static
    {
        $this->aiMonthlyBudgetCents = $aiMonthlyBudgetCents;

        return $this;
    }

    public function getCreatedAt(): DateTimeImmutable
    {
        return $this->createdAt;
    }
}
