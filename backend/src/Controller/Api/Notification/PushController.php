<?php

declare(strict_types=1);

namespace App\Controller\Api\Notification;

use App\Entity\User;
use App\Service\WebPushService;
use JsonException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[Route('/api/push')]
final class PushController extends AbstractController
{
    public function __construct(
        private readonly WebPushService $webPushService,
    ) {
    }

    #[Route('/vapid-public-key', name: 'api_push_vapid_public_key', methods: ['GET'])]
    public function getVapidPublicKey(): JsonResponse
    {
        return $this->json([
            'publicKey' => $this->webPushService->getVapidPublicKey(),
        ]);
    }

    #[Route('/subscribe', name: 'api_push_subscribe', methods: ['POST'])]
    public function subscribe(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }

        $endpoint = $data['endpoint'] ?? '';
        $p256dhKey = $data['keys']['p256dh'] ?? '';
        $authKey = $data['keys']['auth'] ?? '';

        if (empty($endpoint) || empty($p256dhKey) || empty($authKey)) {
            return $this->json(['error' => 'Missing subscription data'], Response::HTTP_BAD_REQUEST);
        }

        $this->webPushService->subscribe($user, $endpoint, $p256dhKey, $authKey);

        return $this->json(['success' => true]);
    }

    #[Route('/unsubscribe', name: 'api_push_unsubscribe', methods: ['DELETE'])]
    public function unsubscribe(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $endpoint = $data['endpoint'] ?? '';

        if (empty($endpoint)) {
            return $this->json(['error' => 'Missing endpoint'], Response::HTTP_BAD_REQUEST);
        }

        $this->webPushService->unsubscribe($endpoint);

        return $this->json(['success' => true]);
    }
}
