<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\UserPreferencesRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: UserPreferencesRepository::class)]
#[ORM\Table(name: 'user_preferences')]
class UserPreferences
{
    #[ORM\Id]
    #[ORM\OneToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'user_id', referencedColumnName: 'id', onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column(name: 'notification_push_enabled', type: Types::BOOLEAN)]
    private bool $notificationPushEnabled = false;

    #[ORM\Column(name: 'notification_email_enabled', type: Types::BOOLEAN)]
    private bool $notificationEmailEnabled = true;

    #[ORM\Column(name: 'notify_new_features', type: Types::BOOLEAN)]
    private bool $notifyNewFeatures = true;

    #[ORM\Column(name: 'notify_promotions', type: Types::BOOLEAN)]
    private bool $notifyPromotions = false;

    #[ORM\Column(name: 'notify_account_activity', type: Types::BOOLEAN)]
    private bool $notifyAccountActivity = true;

    #[ORM\Column(name: 'notify_community_updates', type: Types::BOOLEAN)]
    private bool $notifyCommunityUpdates = false;

    #[ORM\Column(name: 'cookie_analytics', type: Types::BOOLEAN)]
    private bool $cookieAnalytics = false;

    #[ORM\Column(name: 'cookie_marketing', type: Types::BOOLEAN)]
    private bool $cookieMarketing = false;

    public function getUser(): User
    {
        return $this->user;
    }

    public function setUser(User $user): static
    {
        $this->user = $user;

        return $this;
    }

    public function isNotificationPushEnabled(): bool
    {
        return $this->notificationPushEnabled;
    }

    public function setNotificationPushEnabled(bool $notificationPushEnabled): static
    {
        $this->notificationPushEnabled = $notificationPushEnabled;

        return $this;
    }

    public function isNotificationEmailEnabled(): bool
    {
        return $this->notificationEmailEnabled;
    }

    public function setNotificationEmailEnabled(bool $notificationEmailEnabled): static
    {
        $this->notificationEmailEnabled = $notificationEmailEnabled;

        return $this;
    }

    public function isNotifyNewFeatures(): bool
    {
        return $this->notifyNewFeatures;
    }

    public function setNotifyNewFeatures(bool $notifyNewFeatures): static
    {
        $this->notifyNewFeatures = $notifyNewFeatures;

        return $this;
    }

    public function isNotifyPromotions(): bool
    {
        return $this->notifyPromotions;
    }

    public function setNotifyPromotions(bool $notifyPromotions): static
    {
        $this->notifyPromotions = $notifyPromotions;

        return $this;
    }

    public function isNotifyAccountActivity(): bool
    {
        return $this->notifyAccountActivity;
    }

    public function setNotifyAccountActivity(bool $notifyAccountActivity): static
    {
        $this->notifyAccountActivity = $notifyAccountActivity;

        return $this;
    }

    public function isNotifyCommunityUpdates(): bool
    {
        return $this->notifyCommunityUpdates;
    }

    public function setNotifyCommunityUpdates(bool $notifyCommunityUpdates): static
    {
        $this->notifyCommunityUpdates = $notifyCommunityUpdates;

        return $this;
    }

    public function isCookieAnalytics(): bool
    {
        return $this->cookieAnalytics;
    }

    public function setCookieAnalytics(bool $cookieAnalytics): static
    {
        $this->cookieAnalytics = $cookieAnalytics;

        return $this;
    }

    public function isCookieMarketing(): bool
    {
        return $this->cookieMarketing;
    }

    public function setCookieMarketing(bool $cookieMarketing): static
    {
        $this->cookieMarketing = $cookieMarketing;

        return $this;
    }
}
