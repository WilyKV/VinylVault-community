<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\UserPreferences;

final class UserPreferencesResponse
{
    public function __construct(
        public readonly bool $notificationPushEnabled,
        public readonly bool $notificationEmailEnabled,
        public readonly bool $notifyNewFeatures,
        public readonly bool $notifyPromotions,
        public readonly bool $notifyAccountActivity,
        public readonly bool $notifyCommunityUpdates,
        public readonly bool $cookieAnalytics,
        public readonly bool $cookieMarketing,
    ) {
    }

    public static function fromEntity(UserPreferences $prefs): self
    {
        return new self(
            notificationPushEnabled: $prefs->isNotificationPushEnabled(),
            notificationEmailEnabled: $prefs->isNotificationEmailEnabled(),
            notifyNewFeatures: $prefs->isNotifyNewFeatures(),
            notifyPromotions: $prefs->isNotifyPromotions(),
            notifyAccountActivity: $prefs->isNotifyAccountActivity(),
            notifyCommunityUpdates: $prefs->isNotifyCommunityUpdates(),
            cookieAnalytics: $prefs->isCookieAnalytics(),
            cookieMarketing: $prefs->isCookieMarketing(),
        );
    }
}
