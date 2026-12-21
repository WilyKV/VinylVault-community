<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\SubscriptionTier;
use App\Repository\UserRepository;
use DateTimeImmutable;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Validator\Constraints as Assert;

#[ORM\Entity(repositoryClass: UserRepository::class)]
#[ORM\Table(name: '`user`')]
#[ORM\HasLifecycleCallbacks]
class User implements UserInterface, PasswordAuthenticatedUserInterface
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\Column(length: 180, unique: true)]
    #[Assert\NotBlank]
    #[Assert\Email]
    private string $email;

    /** @var list<string> */
    #[ORM\Column]
    private array $roles = [];

    #[ORM\Column]
    private string $password;

    #[ORM\Column(options: ['default' => 0])]
    private int $authVersion = 0;

    #[ORM\Column(length: 64, unique: true, nullable: true)]
    private ?string $passwordResetHash = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $passwordResetExpiresAt = null;

    #[ORM\Column(length: 100, nullable: true)]
    private ?string $displayName = null;

    #[ORM\Column(length: 100, nullable: true)]
    private ?string $firstName = null;

    #[ORM\Column(length: 100, nullable: true)]
    private ?string $lastName = null;

    #[ORM\Column(type: Types::BOOLEAN)]
    private bool $twoFactorEnabled = false;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $twoFactorSecret = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $updatedAt;

    #[ORM\Column(name: 'discogs_access_token', type: Types::TEXT, nullable: true)]
    private ?string $discogsAccessToken = null;

    #[ORM\Column(name: 'discogs_access_token_secret', type: Types::TEXT, nullable: true)]
    private ?string $discogsAccessTokenSecret = null;

    #[ORM\Column(name: 'discogs_username', type: Types::STRING, length: 255, nullable: true)]
    private ?string $discogsUsername = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $googleVisionApiKey = null;

    #[ORM\Column(name: 'subscription_tier', type: Types::STRING, length: 50)]
    private string $subscriptionTier = 'free';

    #[ORM\Column(name: 'subscription_expires_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $subscriptionExpiresAt = null;

    #[ORM\Column(name: 'stripe_customer_id', type: Types::STRING, length: 255, nullable: true, unique: true)]
    private ?string $stripeCustomerId = null;

    #[ORM\Column(name: 'stripe_subscription_id', type: Types::STRING, length: 255, nullable: true)]
    private ?string $stripeSubscriptionId = null;

    #[ORM\Column(name: 'custom_collection_limit', type: Types::INTEGER, nullable: true)]
    private ?int $customCollectionLimit = null;

    #[ORM\Column(name: 'custom_wishlist_limit', type: Types::INTEGER, nullable: true)]
    private ?int $customWishlistLimit = null;

    #[ORM\Column(name: 'custom_share_link_limit', type: Types::INTEGER, nullable: true)]
    private ?int $customShareLinkLimit = null;

    #[ORM\Column(name: 'custom_subscription_label', type: Types::STRING, length: 100, nullable: true)]
    private ?string $customSubscriptionLabel = null;

    #[ORM\Column(name: 'downgrade_target_tier', type: Types::STRING, length: 20, nullable: true, enumType: SubscriptionTier::class)]
    private ?SubscriptionTier $downgradeTargetTier = null;

    #[ORM\Column(name: 'grandfathered_until', type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $grandfatheredUntil = null;

    #[ORM\Column(name: 'catalogue_reward_until', type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $catalogueRewardUntil = null;

    #[ORM\Column(name: 'catalogue_public_profile', type: Types::BOOLEAN, options: ['default' => false])]
    private bool $cataloguePublicProfile = false;

    #[ORM\Column(name: 'catalogue_beta_tester', type: Types::BOOLEAN, options: ['default' => false])]
    private bool $catalogueBetaTester = false;

    #[ORM\Column(name: 'private_deezer_beta_enabled', type: Types::BOOLEAN, options: ['default' => false])]
    private bool $privateDeezerBetaEnabled = false;

    #[ORM\Column(name: 'deletion_requested_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $deletionRequestedAt = null;

    #[ORM\Column(name: 'scheduled_deletion_date', type: Types::DATE_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $scheduledDeletionDate = null;

    #[ORM\Column(name: 'anonymized_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $anonymizedAt = null;

    #[ORM\Column(name: 'email_verified', type: Types::BOOLEAN)]
    private bool $emailVerified = false;

    #[ORM\Column(name: 'email_verification_token', type: Types::STRING, length: 64, nullable: true)]
    private ?string $emailVerificationToken = null;

    #[ORM\Column(name: 'email_verification_expires_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $emailVerificationExpiresAt = null;

    #[ORM\Column(name: 'accepted_terms_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $acceptedTermsAt = null;

    #[ORM\Column(name: 'accepted_privacy_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $acceptedPrivacyAt = null;

    /** @var Collection<int, Vinyl> */
    #[ORM\OneToMany(targetEntity: Vinyl::class, mappedBy: 'user', orphanRemoval: true)]
    private Collection $vinyls;

    /** @var Collection<int, ShareLink> */
    #[ORM\OneToMany(targetEntity: ShareLink::class, mappedBy: 'user', orphanRemoval: true)]
    private Collection $shareLinks;

    /** @var Collection<int, CollectionSpace> */
    #[ORM\OneToMany(targetEntity: CollectionSpace::class, mappedBy: 'user', orphanRemoval: true)]
    #[ORM\OrderBy(['sortOrder' => 'ASC'])]
    private Collection $collectionSpaces;

    public function __construct()
    {
        $this->vinyls = new ArrayCollection();
        $this->shareLinks = new ArrayCollection();
        $this->collectionSpaces = new ArrayCollection();
        $this->createdAt = new DateTimeImmutable();
        $this->updatedAt = new DateTimeImmutable();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getEmail(): string
    {
        return $this->email;
    }

    public function setEmail(string $email): static
    {
        $this->email = $email;

        return $this;
    }

    /**
     * A visual identifier that represents this user.
     *
     * @see UserInterface
     */
    public function getUserIdentifier(): string
    {
        return $this->email;
    }

    /**
     * @see UserInterface
     *
     * @return list<string>
     */
    public function getRoles(): array
    {
        $roles = $this->roles;
        // guarantee every user at least has ROLE_USER
        $roles[] = 'ROLE_USER';

        return array_unique($roles);
    }

    /**
     * @param list<string> $roles
     */
    public function setRoles(array $roles): static
    {
        $this->roles = $roles;

        return $this;
    }

    public function isAdmin(): bool
    {
        return \in_array('ROLE_ADMIN', $this->getRoles(), true);
    }

    public function isPrivateDeezerBetaEnabled(): bool
    {
        return $this->isAdmin() && $this->privateDeezerBetaEnabled;
    }

    public function setPrivateDeezerBetaEnabled(bool $enabled): void
    {
        $this->privateDeezerBetaEnabled = $enabled;
    }

    public function addRole(string $role): static
    {
        if (!\in_array($role, $this->roles, true)) {
            $this->roles[] = $role;
        }

        return $this;
    }

    public function removeRole(string $role): static
    {
        $this->roles = array_filter($this->roles, static fn ($r) => $r !== $role);

        return $this;
    }

    /**
     * @see PasswordAuthenticatedUserInterface
     */
    public function getPassword(): string
    {
        return $this->password;
    }

    public function getAuthVersion(): int
    {
        return $this->authVersion;
    }

    public function requestPasswordReset(string $hash, DateTimeImmutable $expiresAt): void
    {
        $this->passwordResetHash = $hash;
        $this->passwordResetExpiresAt = $expiresAt;
    }

    public function acceptsPasswordReset(string $hash, DateTimeImmutable $now): bool
    {
        return null !== $this->passwordResetHash && null !== $this->passwordResetExpiresAt
            && $this->passwordResetExpiresAt > $now && hash_equals($this->passwordResetHash, $hash);
    }

    public function revokeSessions(): void
    {
        ++$this->authVersion;
        $this->passwordResetHash = null;
        $this->passwordResetExpiresAt = null;
    }

    public function setPassword(string $password): static
    {
        $this->password = $password;

        return $this;
    }

    /**
     * @see UserInterface
     */
    public function eraseCredentials(): void
    {
        // If you store any temporary, sensitive data on the user, clear it here
    }

    public function getDisplayName(): ?string
    {
        return $this->displayName;
    }

    public function setDisplayName(?string $displayName): static
    {
        $this->displayName = $displayName;

        return $this;
    }

    public function getFirstName(): ?string
    {
        return $this->firstName;
    }

    public function setFirstName(?string $firstName): static
    {
        $this->firstName = $firstName;

        return $this;
    }

    public function getLastName(): ?string
    {
        return $this->lastName;
    }

    public function setLastName(?string $lastName): static
    {
        $this->lastName = $lastName;

        return $this;
    }

    public function isTwoFactorEnabled(): bool
    {
        return $this->twoFactorEnabled;
    }

    public function setTwoFactorEnabled(bool $twoFactorEnabled): static
    {
        $this->twoFactorEnabled = $twoFactorEnabled;

        return $this;
    }

    public function getTwoFactorSecret(): ?string
    {
        return $this->twoFactorSecret;
    }

    public function setTwoFactorSecret(?string $twoFactorSecret): static
    {
        $this->twoFactorSecret = $twoFactorSecret;

        return $this;
    }

    public function getCreatedAt(): DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getUpdatedAt(): DateTimeImmutable
    {
        return $this->updatedAt;
    }

    #[ORM\PreUpdate]
    public function setUpdatedAtValue(): void
    {
        $this->updatedAt = new DateTimeImmutable();
    }

    /**
     * @return Collection<int, Vinyl>
     */
    public function getVinyls(): Collection
    {
        return $this->vinyls;
    }

    public function addVinyl(Vinyl $vinyl): static
    {
        if (!$this->vinyls->contains($vinyl)) {
            $this->vinyls->add($vinyl);
            $vinyl->setUser($this);
        }

        return $this;
    }

    public function removeVinyl(Vinyl $vinyl): static
    {
        if ($this->vinyls->removeElement($vinyl)) {
            // set the owning side to null (unless already changed)
            if ($vinyl->getUser() === $this) {
                $vinyl->setUser(null);
            }
        }

        return $this;
    }

    /**
     * @return Collection<int, ShareLink>
     */
    public function getShareLinks(): Collection
    {
        return $this->shareLinks;
    }

    public function addShareLink(ShareLink $shareLink): static
    {
        if (!$this->shareLinks->contains($shareLink)) {
            $this->shareLinks->add($shareLink);
            $shareLink->setUser($this);
        }

        return $this;
    }

    public function removeShareLink(ShareLink $shareLink): static
    {
        if ($this->shareLinks->removeElement($shareLink)) {
            // set the owning side to null (unless already changed)
            if ($shareLink->getUser() === $this) {
                $shareLink->setUser(null);
            }
        }

        return $this;
    }

    public function getDiscogsAccessToken(): ?string
    {
        return $this->discogsAccessToken;
    }

    public function setDiscogsAccessToken(?string $discogsAccessToken): static
    {
        $this->discogsAccessToken = $discogsAccessToken;

        return $this;
    }

    public function getDiscogsAccessTokenSecret(): ?string
    {
        return $this->discogsAccessTokenSecret;
    }

    public function setDiscogsAccessTokenSecret(?string $discogsAccessTokenSecret): static
    {
        $this->discogsAccessTokenSecret = $discogsAccessTokenSecret;

        return $this;
    }

    public function getDiscogsUsername(): ?string
    {
        return $this->discogsUsername;
    }

    public function setDiscogsUsername(?string $discogsUsername): static
    {
        $this->discogsUsername = $discogsUsername;

        return $this;
    }

    public function isConnectedToDiscogs(): bool
    {
        return null !== $this->discogsAccessToken && null !== $this->discogsAccessTokenSecret;
    }

    public function disconnectDiscogs(): static
    {
        $this->discogsAccessToken = null;
        $this->discogsAccessTokenSecret = null;
        $this->discogsUsername = null;

        return $this;
    }

    public function getGoogleVisionApiKey(): ?string
    {
        return $this->googleVisionApiKey;
    }

    public function setGoogleVisionApiKey(?string $googleVisionApiKey): static
    {
        $this->googleVisionApiKey = $googleVisionApiKey;

        return $this;
    }

    public function getSubscriptionTier(): SubscriptionTier
    {
        return SubscriptionTier::tryFrom($this->subscriptionTier) ?? SubscriptionTier::FREE;
    }

    public function getSubscriptionTierRaw(): string
    {
        return $this->subscriptionTier;
    }

    public function setSubscriptionTier(SubscriptionTier $subscriptionTier): static
    {
        $this->subscriptionTier = $subscriptionTier->value;

        return $this;
    }

    public function setSubscriptionTierRaw(string $tier): static
    {
        $this->subscriptionTier = $tier;

        return $this;
    }

    public function getSubscriptionExpiresAt(): ?DateTimeImmutable
    {
        return $this->subscriptionExpiresAt;
    }

    public function setSubscriptionExpiresAt(?DateTimeImmutable $subscriptionExpiresAt): static
    {
        $this->subscriptionExpiresAt = $subscriptionExpiresAt;

        return $this;
    }

    public function isPremium(): bool
    {
        if (SubscriptionTier::PREMIUM !== $this->getSubscriptionTier()) {
            return false;
        }

        // Vérifier l'expiration
        if ($this->subscriptionExpiresAt && $this->subscriptionExpiresAt < new DateTimeImmutable()) {
            return false;
        }

        return true;
    }

    /**
     * @return Collection<int, CollectionSpace>
     */
    public function getCollectionSpaces(): Collection
    {
        return $this->collectionSpaces;
    }

    public function addCollectionSpace(CollectionSpace $collectionSpace): static
    {
        if (!$this->collectionSpaces->contains($collectionSpace)) {
            $this->collectionSpaces->add($collectionSpace);
            $collectionSpace->setUser($this);
        }

        return $this;
    }

    public function removeCollectionSpace(CollectionSpace $collectionSpace): static
    {
        if ($this->collectionSpaces->removeElement($collectionSpace)) {
            if ($collectionSpace->getUser() === $this) {
                $collectionSpace->setUser(null);
            }
        }

        return $this;
    }

    public function getStripeCustomerId(): ?string
    {
        return $this->stripeCustomerId;
    }

    public function setStripeCustomerId(?string $stripeCustomerId): self
    {
        $this->stripeCustomerId = $stripeCustomerId;

        return $this;
    }

    public function getStripeSubscriptionId(): ?string
    {
        return $this->stripeSubscriptionId;
    }

    public function setStripeSubscriptionId(?string $stripeSubscriptionId): self
    {
        $this->stripeSubscriptionId = $stripeSubscriptionId;

        return $this;
    }

    public function getCustomCollectionLimit(): ?int
    {
        return $this->customCollectionLimit;
    }

    public function setCustomCollectionLimit(?int $customCollectionLimit): static
    {
        $this->customCollectionLimit = $customCollectionLimit;

        return $this;
    }

    public function getCustomWishlistLimit(): ?int
    {
        return $this->customWishlistLimit;
    }

    public function setCustomWishlistLimit(?int $customWishlistLimit): static
    {
        $this->customWishlistLimit = $customWishlistLimit;

        return $this;
    }

    public function getCustomShareLinkLimit(): ?int
    {
        return $this->customShareLinkLimit;
    }

    public function setCustomShareLinkLimit(?int $customShareLinkLimit): static
    {
        $this->customShareLinkLimit = $customShareLinkLimit;

        return $this;
    }

    public function getCustomSubscriptionLabel(): ?string
    {
        return $this->customSubscriptionLabel;
    }

    public function setCustomSubscriptionLabel(?string $customSubscriptionLabel): static
    {
        $this->customSubscriptionLabel = $customSubscriptionLabel;

        return $this;
    }

    public function getDowngradeTargetTier(): ?SubscriptionTier
    {
        return $this->downgradeTargetTier;
    }

    public function setDowngradeTargetTier(?SubscriptionTier $downgradeTargetTier): static
    {
        $this->downgradeTargetTier = $downgradeTargetTier;

        return $this;
    }

    public function getGrandfatheredUntil(): ?DateTimeImmutable
    {
        return $this->grandfatheredUntil;
    }

    public function getCatalogueRewardUntil(): ?DateTimeImmutable
    {
        return $this->catalogueRewardUntil;
    }

    public function hasCataloguePublicProfile(): bool
    {
        return $this->cataloguePublicProfile;
    }

    public function isCatalogueBetaTester(): bool
    {
        return $this->catalogueBetaTester;
    }

    public function setCatalogueBetaTester(bool $joined): void
    {
        $this->catalogueBetaTester = $joined;
        if (!$joined) {
            $this->cataloguePublicProfile = false;
        }
    }

    public function setCataloguePublicProfile(bool $visible): void
    {
        $this->cataloguePublicProfile = $visible;
    }

    public function setCatalogueRewardUntil(DateTimeImmutable $until): void
    {
        $this->catalogueRewardUntil = $until;
    }

    public function setGrandfatheredUntil(?DateTimeImmutable $grandfatheredUntil): static
    {
        $this->grandfatheredUntil = $grandfatheredUntil;

        return $this;
    }

    public function getDeletionRequestedAt(): ?DateTimeImmutable
    {
        return $this->deletionRequestedAt;
    }

    public function setDeletionRequestedAt(?DateTimeImmutable $deletionRequestedAt): static
    {
        $this->deletionRequestedAt = $deletionRequestedAt;

        return $this;
    }

    public function getScheduledDeletionDate(): ?DateTimeImmutable
    {
        return $this->scheduledDeletionDate;
    }

    public function setScheduledDeletionDate(?DateTimeImmutable $scheduledDeletionDate): static
    {
        $this->scheduledDeletionDate = $scheduledDeletionDate;

        return $this;
    }

    public function getAnonymizedAt(): ?DateTimeImmutable
    {
        return $this->anonymizedAt;
    }

    public function setAnonymizedAt(?DateTimeImmutable $anonymizedAt): static
    {
        $this->anonymizedAt = $anonymizedAt;

        return $this;
    }

    public function isEmailVerified(): bool
    {
        return $this->emailVerified;
    }

    public function setEmailVerified(bool $emailVerified): static
    {
        $this->emailVerified = $emailVerified;

        return $this;
    }

    public function getEmailVerificationToken(): ?string
    {
        return $this->emailVerificationToken;
    }

    public function setEmailVerificationToken(?string $emailVerificationToken): static
    {
        $this->emailVerificationToken = $emailVerificationToken;

        return $this;
    }

    public function getEmailVerificationExpiresAt(): ?DateTimeImmutable
    {
        return $this->emailVerificationExpiresAt;
    }

    public function setEmailVerificationExpiresAt(?DateTimeImmutable $emailVerificationExpiresAt): static
    {
        $this->emailVerificationExpiresAt = $emailVerificationExpiresAt;

        return $this;
    }

    public function getAcceptedTermsAt(): ?DateTimeImmutable
    {
        return $this->acceptedTermsAt;
    }

    public function setAcceptedTermsAt(?DateTimeImmutable $acceptedTermsAt): static
    {
        $this->acceptedTermsAt = $acceptedTermsAt;

        return $this;
    }

    public function getAcceptedPrivacyAt(): ?DateTimeImmutable
    {
        return $this->acceptedPrivacyAt;
    }

    public function setAcceptedPrivacyAt(?DateTimeImmutable $acceptedPrivacyAt): static
    {
        $this->acceptedPrivacyAt = $acceptedPrivacyAt;

        return $this;
    }

    public function anonymize(): static
    {
        $this->email = 'deleted_'.$this->id.'@anonymized.local';
        $this->displayName = null;
        $this->firstName = null;
        $this->lastName = null;
        $this->discogsAccessToken = null;
        $this->discogsAccessTokenSecret = null;
        $this->discogsUsername = null;
        $this->googleVisionApiKey = null;
        $this->twoFactorSecret = null;
        $this->twoFactorEnabled = false;
        $this->stripeCustomerId = null;
        $this->stripeSubscriptionId = null;
        $this->anonymizedAt = new DateTimeImmutable();

        return $this;
    }
}
