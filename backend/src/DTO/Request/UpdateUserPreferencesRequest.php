<?php

declare(strict_types=1);

namespace App\DTO\Request;

class UpdateUserPreferencesRequest
{
    public function __construct(
        public readonly ?bool $notificationPushEnabled = null,
        public readonly ?bool $notificationEmailEnabled = null,
        public readonly ?bool $notifyNewFeatures = null,
        public readonly ?bool $notifyPromotions = null,
        public readonly ?bool $notifyAccountActivity = null,
        public readonly ?bool $notifyCommunityUpdates = null,
        public readonly ?bool $cookieAnalytics = null,
        public readonly ?bool $cookieMarketing = null,
    ) {
    }
}
