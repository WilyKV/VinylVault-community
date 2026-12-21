<?php

declare(strict_types=1);

namespace App\Controller\Api\Auth;

use App\Service\PasswordRecovery;
use JsonException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/auth')]
final class PasswordRecoveryController extends AbstractController
{
    public function __construct(
        private readonly PasswordRecovery $recovery,
        private readonly RateLimiterFactory $passwordRecoveryLimiter,
    ) {
    }

    #[Route('/forgot-password', name: 'api_auth_forgot_password', methods: ['POST'])]
    public function requestReset(Request $request): JsonResponse
    {
        $data = $this->payload($request);
        $email = $data['email'] ?? null;
        if (\is_string($email)) {
            $email = strtolower(trim($email));
            if (\strlen($email) <= 180 && filter_var($email, \FILTER_VALIDATE_EMAIL)
                && $this->passwordRecoveryLimiter->create('request-ip-'.$request->getClientIp())->consume()->isAccepted()
                && $this->passwordRecoveryLimiter->create('request-email-'.hash('sha256', $email))->consume()->isAccepted()
            ) {
                $request->attributes->set(PasswordRecovery::REQUEST_EMAIL, $email);
            }
        }

        return $this->json(['accepted' => true], Response::HTTP_ACCEPTED);
    }

    #[Route('/reset-password', name: 'api_auth_reset_password', methods: ['POST'])]
    public function reset(Request $request): JsonResponse
    {
        if (!$this->passwordRecoveryLimiter->create('reset-ip-'.$request->getClientIp())->consume()->isAccepted()) {
            return $this->json(['error' => 'rate_limit'], Response::HTTP_TOO_MANY_REQUESTS);
        }

        $data = $this->payload($request);
        $password = $data['password'] ?? null;
        if (!\is_string($password) || \strlen($password) < 12 || \strlen($password) > 72
            || !preg_match('/[A-Z]/', $password) || !preg_match('/[a-z]/', $password)
            || !preg_match('/[0-9]/', $password) || !preg_match('/[\W_]/', $password)
        ) {
            return $this->json(['error' => 'invalid_password'], Response::HTTP_BAD_REQUEST);
        }

        $token = $data['token'] ?? null;
        if (!\is_string($token) || !preg_match('/^[a-f0-9]{64}$/D', $token) || !$this->recovery->reset($token, $password)) {
            return $this->json(['error' => 'invalid_recovery_link'], Response::HTTP_BAD_REQUEST);
        }

        return $this->json(['success' => true]);
    }

    /** @return array<array-key, mixed> */
    private function payload(Request $request): array
    {
        try {
            $data = json_decode($request->getContent(), true, 16, \JSON_THROW_ON_ERROR);

            return \is_array($data) ? $data : [];
        } catch (JsonException) {
            return [];
        }
    }
}
