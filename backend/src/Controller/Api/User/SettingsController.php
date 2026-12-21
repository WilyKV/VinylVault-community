<?php

declare(strict_types=1);

namespace App\Controller\Api\User;

use App\Entity\User;
use App\Service\EncryptionService;
use Doctrine\ORM\EntityManagerInterface;
use JsonException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[Route('/api/user')]
final class SettingsController extends AbstractController
{
    public function __construct(
        private readonly EncryptionService $encryptionService,
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    #[Route('/discogs-token', name: 'api_user_get_discogs_token', methods: ['GET'])]
    public function getDiscogsToken(#[CurrentUser] ?User $user): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        return $this->json(['hasToken' => null !== $user->getDiscogsAccessToken()], headers: ['Cache-Control' => 'private, no-store']);
    }

    #[Route('/discogs-token', name: 'api_user_set_discogs_token', methods: ['PUT'])]
    public function setDiscogsToken(#[CurrentUser] ?User $user, Request $request): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $token = $data['token'] ?? null;

        if (null === $token || '' === $token) {
            $user->setDiscogsAccessToken(null);
        } else {
            $encryptedToken = $this->encryptionService->encrypt($token);
            $user->setDiscogsAccessToken($encryptedToken);
        }

        $this->entityManager->flush();

        return $this->json(['success' => true]);
    }

    #[Route('/discogs-token', name: 'api_user_delete_discogs_token', methods: ['DELETE'])]
    public function deleteDiscogsToken(#[CurrentUser] ?User $user): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        $user->setDiscogsAccessToken(null);
        $this->entityManager->flush();

        return $this->json(['success' => true]);
    }

    #[Route('/google-vision-key', name: 'api_user_get_google_vision_key', methods: ['GET'])]
    public function getGoogleVisionKey(#[CurrentUser] ?User $user): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        return $this->json(['hasKey' => null !== $user->getGoogleVisionApiKey()], headers: ['Cache-Control' => 'private, no-store']);
    }

    #[Route('/google-vision-key', name: 'api_user_set_google_vision_key', methods: ['PUT'])]
    public function setGoogleVisionKey(#[CurrentUser] ?User $user, Request $request): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $key = $data['key'] ?? null;

        if (null === $key || '' === $key) {
            $user->setGoogleVisionApiKey(null);
        } else {
            $encryptedKey = $this->encryptionService->encrypt($key);
            $user->setGoogleVisionApiKey($encryptedKey);
        }

        $this->entityManager->flush();

        return $this->json(['success' => true]);
    }

    #[Route('/google-vision-key', name: 'api_user_delete_google_vision_key', methods: ['DELETE'])]
    public function deleteGoogleVisionKey(#[CurrentUser] ?User $user): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        $user->setGoogleVisionApiKey(null);
        $this->entityManager->flush();

        return $this->json(['success' => true]);
    }
}
