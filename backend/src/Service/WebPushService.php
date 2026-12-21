<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\PushSubscription;
use App\Entity\User;
use App\Repository\PushSubscriptionRepository;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;

class WebPushService
{
    private ?WebPush $webPush = null;

    public function __construct(
        private readonly PushSubscriptionRepository $pushSubscriptionRepository,
        private readonly string $vapidPublicKey,
        private readonly string $vapidPrivateKey,
    ) {
    }

    public function subscribe(User $user, string $endpoint, string $p256dhKey, string $authKey): void
    {
        // Remove existing subscription for this endpoint
        $this->pushSubscriptionRepository->removeByEndpoint($endpoint);

        $sub = new PushSubscription();
        $sub->setUser($user);
        $sub->setEndpoint($endpoint);
        $sub->setP256dhKey($p256dhKey);
        $sub->setAuthKey($authKey);

        $this->pushSubscriptionRepository->save($sub, true);
    }

    public function unsubscribe(string $endpoint): void
    {
        $this->pushSubscriptionRepository->removeByEndpoint($endpoint);
    }

    public function sendNotification(User $user, string $title, string $body, ?string $url = null): void
    {
        $webPush = $this->getWebPush();
        $subscriptions = $this->pushSubscriptionRepository->findByUser($user);

        foreach ($subscriptions as $sub) {
            $subscription = Subscription::create([
                'endpoint' => $sub->getEndpoint(),
                'publicKey' => $sub->getP256dhKey(),
                'authToken' => $sub->getAuthKey(),
            ]);

            $payload = json_encode([
                'title' => $title,
                'body' => $body,
                'url' => $url,
            ]);

            $webPush->queueNotification($subscription, $payload);
        }

        foreach ($webPush->flush() as $report) {
            if ($report->isExpired()) {
                $this->pushSubscriptionRepository->removeByEndpoint($report->getEndpoint());
            }
        }
    }

    public function getVapidPublicKey(): string
    {
        return $this->vapidPublicKey;
    }

    private function getWebPush(): WebPush
    {
        if (null === $this->webPush) {
            $this->webPush = new WebPush([
                'VAPID' => [
                    'subject' => 'mailto:contact@vinylvault.app',
                    'publicKey' => $this->vapidPublicKey,
                    'privateKey' => $this->vapidPrivateKey,
                ],
            ]);
        }

        return $this->webPush;
    }
}
