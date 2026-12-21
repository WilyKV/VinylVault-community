<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\FeatureTrialUsageRepository;
use DateTimeImmutable;
use Doctrine\ORM\Mapping as ORM;
use InvalidArgumentException;

#[ORM\Entity(repositoryClass: FeatureTrialUsageRepository::class)]
#[ORM\Table(name: 'feature_trial_usage')]
#[ORM\UniqueConstraint(name: 'unique_user_feature', columns: ['user_id', 'feature_key'])]
#[ORM\Index(columns: ['user_id'], name: 'idx_user_id')]
class FeatureTrialUsage
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'user_id', referencedColumnName: 'id', nullable: false, onDelete: 'CASCADE')]
    private ?User $user = null;

    #[ORM\Column(length: 64)]
    private string $featureKey = '';

    #[ORM\Column(type: 'datetime_immutable')]
    private DateTimeImmutable $consumedAt;

    public function __construct()
    {
        $this->consumedAt = new DateTimeImmutable();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getUser(): ?User
    {
        return $this->user;
    }

    public function setUser(User $user): static
    {
        $this->user = $user;

        return $this;
    }

    public function getFeatureKey(): string
    {
        return $this->featureKey;
    }

    public function setFeatureKey(string $featureKey): static
    {
        if ('' === $featureKey) {
            throw new InvalidArgumentException('Feature key must not be empty.');
        }

        $this->featureKey = $featureKey;

        return $this;
    }

    public function getConsumedAt(): DateTimeImmutable
    {
        return $this->consumedAt;
    }

    public function setConsumedAt(DateTimeImmutable $consumedAt): static
    {
        $this->consumedAt = $consumedAt;

        return $this;
    }
}
